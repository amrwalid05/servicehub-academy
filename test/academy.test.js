import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import {request as http} from 'node:http'
import {once} from 'node:events'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {openDB} from '../server/db.js'
import {buildApp} from '../server/app.js'
import {initialize,demos} from '../server/seed.js'
import {DAY,instant,local,overlap} from '../server/rules.js'
import {enroll} from '../server/academy.js'

const endpoint='orbit-'+process.pid+'-'+Date.now()
const socketPath=process.platform==='win32'?'\\\\.\\pipe\\'+endpoint:join(tmpdir(),endpoint+'.sock')
const start=instant('2027-01-01T09:00')
let db,server,now=start,admin,student,guest,catalog,extra
function client(){
 let cookie=''
 const call=(path,body,method=body?'POST':'GET',csrf=true)=>new Promise((resolve,reject)=>{
   const req=http({socketPath,path:'/api'+path,method,headers:{cookie,'content-type':'application/json',...(csrf?{'X-Orbit':'web'}:{})}},res=>{
     if(res.headers['set-cookie'])cookie=res.headers['set-cookie'][0].split(';')[0]
     let data='';res.on('data',chunk=>data+=chunk);res.on('end',()=>resolve({status:res.statusCode,data:JSON.parse(data)}))
   })
   req.on('error',reject);req.end(body?JSON.stringify(body):undefined)
 })
 return call
}
const status=(res,expected)=>assert.equal(res.status,expected,JSON.stringify(res.data?.error))
before(async()=>{
 const url=process.env.TEST_DATABASE_URL
 if(url&&!/^\/orbit_test_[a-z0-9_]+$/.test(new URL(url).pathname))throw Error('Use a fresh database named orbit_test_<unique> only.')
 db=await openDB({url,file:':memory:'})
 assert.equal(await db.read(q=>q.one('SELECT id FROM users LIMIT 1')),undefined,'The test database must be empty.')
 await initialize(db,{demo:true,now})
 server=buildApp(db,{demo:true,now:()=>now}).listen(socketPath);await once(server,'listening')
 guest=client();admin=client();student=client();extra=client()
 status(await admin('/auth/login',{email:demos.admin,password:demos.password}),200)
 status(await student('/auth/login',{email:demos.student,password:demos.password}),200)
 catalog=(await guest('/courses')).data
})
after(async()=>{if(server)await new Promise(resolve=>server.close(resolve));if(db)await db.close()})

test('public catalog reports seats once per person and never includes a roster',async()=>{
 assert.equal(catalog.courses.length,6)
 assert.equal(catalog.groups.length,8)
 const groups=(await guest('/courses/1/groups')).data
 assert.deepEqual(groups.map(g=>g.remaining),[0,1])
 assert.equal(groups[0].meetings.length,4)
 assert.doesNotMatch(JSON.stringify(catalog),/password|@orbit|student_id|token_hash/i)
 status(await guest('/courses/999/groups'),404)
})
test('registration, duplicate email, password checks and role enforcement',async()=>{
 const data={name:'Demo Tester',email:'tester@example.com',password:'testingEnrollment',role:'admin'}
 const reg=await extra('/auth/register',data)
 status(reg,201);assert.equal(reg.data.role,'student')
 status(await guest('/auth/register',{...data,email:'TESTER@example.com'}),409)
 status(await guest('/auth/login',{...data,password:'notThisPassword'}),401)
 status(await guest('/auth/login',data,'POST',false),403)
 status(await guest('/admin/overview'),401)
 status(await student('/admin/overview'),403)
 status(await extra('/admin/groups',{}),403)
 status(await guest('/enrollments',{group_id:2}),401)
 assert.doesNotMatch(JSON.stringify((await admin('/admin/overview')).data),/password_hash|token_hash/)
})
test('conflicting lessons and full groups are rejected even for office enrollment',async()=>{
 status(await student('/enrollments',{group_id:1}),409)
 const res=await student('/enrollments',{group_id:2})
 status(res,409);assert.match(res.data.error,/SQL-A/)
 status(await admin('/admin/enrollments',{student_id:2,group_id:2}),409)
})
test('booking identity comes from the session and retries use the existing seat',async()=>{
 const data={group_id:2,student_id:2,fee_minor:1}
 const one=await extra('/enrollments',data),two=await extra('/enrollments',data)
 status(one,201);status(two,200);assert.equal(one.data.id,two.data.id)
 const [mine]=(await extra('/me/enrollments')).data
 assert.equal(mine.fee_minor,120000);assert.equal(mine.group.meetings.length,4)
 status(await student('/enrollments/'+mine.id+'/cancel',{}),404)
 status(await extra('/enrollments/'+mine.id+'/cancel',{}),200)
 assert.equal((await extra('/enrollments',data)).data.id,mine.id)
 status(await extra('/enrollments/'+mine.id+'/cancel',{}),200)
})
test('20 different students race for the last seat, with exactly one success',async()=>{
 const ids=await db.write(async q=>{
   const list=[]
   for(let n=0;n<20;n++)list.push(await q.run("INSERT INTO users(name,email,role,password_hash,created_at) VALUES (?,?,'student',?,?)",['Participant '+n,'test'+n+'@example.com','disabled',now]))
   return list
 })
 const responses=await Promise.allSettled(ids.map(id=>db.write(q=>enroll(q,id,2,now))))
 assert.equal(responses.filter(r=>r.status==='fulfilled'&&r.value.created).length,1)
 assert.equal(responses.filter(r=>r.status==='rejected'&&r.reason.status===409&&r.reason.message.includes('full')).length,19)
 const winner=responses.find(r=>r.status==='fulfilled')
 assert.equal((await guest('/courses/1/groups')).data[1].remaining,0)
 status(await admin('/enrollments/'+winner.value.id+'/cancel',{}),200)
 assert.equal((await guest('/courses/1/groups')).data[1].remaining,1)
})
test('two conflicting requests by the same student cannot both succeed',async()=>{
 const id=(await extra('/session')).data.user.id
 const settled=await Promise.allSettled([2,3].map(g=>db.write(q=>enroll(q,id,g,now))))
 assert.equal(settled.filter(x=>x.status==='fulfilled').length,1)
 assert.equal(settled.find(x=>x.status==='rejected').reason.status,409)
 const one=settled.find(x=>x.status==='fulfilled').value
 status(await extra('/enrollments/'+one.id+'/cancel',{}),200)
})
test('admin can set up resources, publish a draft, enroll for a student and cancel a whole group',async()=>{
 const course={title:'Web testing',description:'Practical QA',art:'code',level:'Advanced',syllabus:'Testing|Debugging'}
 const cid=(await admin('/admin/courses',course)).data.id
 status(await admin('/admin/courses/'+cid,{...course,title:'Browser QA'},'PATCH'),200)
 const teacher=(await admin('/admin/instructors',{name:'New Teacher'})).data.id
 const room=(await admin('/admin/rooms',{name:'Studio 2',capacity:6})).data.id
 const data={code:'QA-1',course_id:cid,instructor_id:teacher,room_id:room,seat_limit:6,fee_minor:80000,state:'draft',meetings:[{start:'2027-02-03T09:00',end:'2027-02-03T11:00'}]}
 status(await admin('/admin/groups',{...data,seat_limit:7}),400)
 status(await admin('/admin/groups',{...data,meetings:[...data.meetings,...data.meetings]}),409)
 const group=(await admin('/admin/groups',data)).data.id
 assert.equal((await guest('/courses/'+cid+'/groups')).data.length,0)
 const pub={...data,state:'published'}
 status(await admin('/admin/groups/'+group,pub,'PATCH'),200)
 status(await admin('/admin/groups',{...pub,code:'QA-2',room_id:1}),409)
 status(await admin('/admin/groups',{...pub,code:'QA-3',instructor_id:1}),409)
 status(await admin('/admin/courses/'+cid+'/archive',{archived:true}),409)
 status(await admin('/admin/enrollments',{group_id:group,student_id:2}),201)
 status(await admin('/admin/groups/'+group+'/cancel',{}),200)
 assert.equal((await student('/me/enrollments')).data.find(e=>e.group_id===group).status,'cancelled')
 status(await admin('/admin/courses/'+cid+'/archive',{archived:true}),200)
 assert.equal((await guest('/courses')).data.courses.some(c=>c.id===cid),false)
 status(await admin('/admin/courses/'+cid+'/archive',{archived:false}),200)
 status(await admin('/admin/students/2',{name:'Mariam',phone:'+20 555 0100'},'PATCH'),200)
 assert.equal((await student('/session')).data.user.name,'Mariam')
})
test('withdrawal boundary is inclusive at exactly 24 hours',async()=>{
 const [confirmed]=(await student('/me/enrollments')).data.filter(e=>e.status==='confirmed')
 const cutoff=confirmed.group.meetings[0].start_utc-DAY
 const url='/enrollments/'+confirmed.id+'/cancel'
 for(const [time,want] of [[cutoff+60000,409],[cutoff,200]]){
   now=time
   const signed=client();status(await signed('/auth/login',{email:demos.student,password:demos.password}),200)
   status(await signed(url,{}),want)
 }
 now=start
})
test('failed transactions roll back all writes',async()=>{
 await assert.rejects(db.write(async q=>{
   await q.run("INSERT INTO rooms(name,capacity) VALUES ('Rollback',4)")
   throw Error('Test rollback')
 }))
 assert.equal(await db.read(q=>q.one("SELECT id FROM rooms WHERE name='Rollback'")),undefined)
})
test('Cairo wall times and back-to-back lessons',()=>{
 for(const stamp of ['2027-01-03T18:00','2027-08-03T12:00'])assert.equal(local(instant(stamp)),stamp)
 assert.equal(overlap({start_utc:1,end_utc:2},{start_utc:2,end_utc:3}),false)
 assert.throws(()=>instant('2027-02-31T12:00'))
})
test('session lifetime and sign-out',async()=>{
 const tester=client()
 status(await tester('/auth/login',{email:demos.admin,password:demos.password}),200)
 now=start+8*DAY
 status(await tester('/admin/overview'),401)
 now=start
 status(await tester('/auth/logout',{}),200)
 status(await tester('/admin/overview'),401)
})
