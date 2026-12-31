import express from 'express'
import helmet from 'helmet'
import {rateLimit} from 'express-rate-limit'
import {randomBytes} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {check, text, email, integer, phone, passwordHash, digest, verify, safeUser,DAY} from './rules.js'
import {catalog, saveCourse,saveGroup,enroll,cancel} from './academy.js'
import {demos} from './seed.js'
const publicDir=fileURLToPath(new URL('../public/',import.meta.url))
const sessionKey=req=>digest((req.headers.cookie||'').match(/(?:^|; *)orbit=([a-f0-9]{64})(?:;|$)/)?.[1]||'')
const apiCall=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res,next)).catch(next)
const publicFields='id,name,email,phone,role,created_at'
export function buildApp(db,{demo=false,production=false,now=Date.now}={}){
  const app=express(),api=express.Router()
  app.disable('x-powered-by')
  app.use(helmet({strictTransportSecurity:production?undefined:false,contentSecurityPolicy:{directives:{
    'default-src':["'self'"],'script-src':["'self'"],'img-src':["'self'",'data:'],'style-src':["'self'","'unsafe-inline'"],'form-action':["'self'"],'frame-ancestors':["'none'"],'upgrade-insecure-requests':production?[]:null
  }}}))
  app.use('/api',api)
  api.use(express.json({limit:'48kb'}))
  api.use(apiCall(async(req,res,next)=>{
    res.set('Cache-Control','no-store')
    if(req.method!=='GET'){
      check(req.is('application/json')&&req.get('X-Orbit')==='web','Use the same-origin JSON client.',403)
      check(!req.get('Sec-Fetch-Site')||req.get('Sec-Fetch-Site')==='same-origin','Cross-site request denied.',403)
      check(req.body&&!Array.isArray(req.body),'Missing request data.')
    }
    if(req.headers.cookie)req.user=await db.read(q=>q.one('SELECT u.id,u.name,u.role,u.phone,u.email FROM users u JOIN auth_sessions a ON u.id=a.user_id WHERE a.token_hash=? AND a.expires_at>?',[sessionKey(req),now()]))
    next()
  }))
  const only=role=>(req,res,next)=>{
    if(!req.user)return res.status(401).json({error:'Sign in to continue.'})
    if(role&&req.user.role!==role)return res.status(403).json({error:'Permission denied.'})
    next()
  }
  const authLimit=rateLimit({windowMs:15*60000,limit:25,standardHeaders:true,legacyHeaders:false,skipSuccessfulRequests:true,
    message:{error:'Too many attempts. Please try again in 15 minutes.'},
    keyGenerator:req=>req.ip||'local'})
  const cookie={httpOnly:true,secure:production,sameSite:'lax',path:'/'}
  async function signIn(req,res,user){
    const token=randomBytes(32).toString('hex')
    await db.write(async q=>{
      await q.run('DELETE FROM auth_sessions WHERE expires_at<=? OR token_hash=?',[now(),sessionKey(req)])
      await q.run('INSERT INTO auth_sessions(token_hash,user_id,expires_at) VALUES (?,?,?)',[digest(token),user.id,now()+7*DAY])
    })
    res.cookie('orbit',token,{...cookie,maxAge:7*DAY}).json(safeUser(user))
  }
  api.post('/auth/register',authLimit,apiCall(async(req,res)=>{
    const b=req.body, fields=[text(b.name),email(b.email),phone(b.phone),await passwordHash(b.password),now()]
    const user=await db.write(async q=>{
      const id=await q.run("INSERT INTO users(name,email,phone,password_hash,role,created_at) VALUES (?,?,?,?,'student',?)",fields)
      return q.one('SELECT '+publicFields+' FROM users WHERE id=?',[id])
    })
    await signIn(req,res.status(201),user)
  }))
  api.post('/auth/login',authLimit,apiCall(async(req,res)=>{
    const address=email(req.body.email)
    const user=await db.read(q=>q.one('SELECT * FROM users WHERE email=?',[address]))
    const dummy='0'.repeat(32)+':'+'0'.repeat(64)
    check(await verify(req.body.password,user?.password_hash||dummy)&&user,'Incorrect email or password.',401)
    await signIn(req,res,user)
  }))
  api.post('/auth/logout',apiCall(async(req,res)=>{
    await db.write(q=>q.run('DELETE FROM auth_sessions WHERE token_hash=?',[sessionKey(req)]))
    res.clearCookie('orbit',cookie).json({ok:true})
  }))
  api.get('/session',(req,res)=>res.json({user:req.user||null,demo:demo?demos:null,now:now()}))
  api.get('/courses',apiCall(async(req,res)=>res.json(await db.read(q=>catalog(q)))))
  api.get('/courses/:id/groups',apiCall(async(req,res)=>{
    const id=integer(req.params.id)
    const data=await db.read(q=>catalog(q))
    check(data.courses.some(c=>c.id===id),'Course not found.',404)
    res.json(data.groups.filter(g=>g.course_id===id))
  }))
  api.get('/me/enrollments',only('student'),apiCall(async(req,res)=>{
    const data=await db.read(async q=>{
      const courses=await catalog(q,true)
      const rows=await q.all('SELECT * FROM enrollments WHERE student_id=? ORDER BY confirmed_at DESC',[req.user.id])
      return rows.map(e=>({...e,group:courses.groups.find(g=>g.id===e.group_id)}))
    })
    res.json(data)
  }))
  const book=admin=>apiCall(async(req,res)=>{
    const student=admin?integer(req.body.student_id):req.user.id
    const result=await db.write(q=>enroll(q,student,integer(req.body.group_id),now()))
    res.status(result.created?201:200).json(result)
  })
  api.post('/enrollments',only('student'),book(false))
  api.post('/enrollments/:id/cancel',only(),apiCall(async(req,res)=>{
    await db.write(q=>cancel(q,integer(req.params.id),req.user,now()))
    res.json({ok:true})
  }))
  api.use('/admin',only('admin'))
  api.post('/admin/enrollments',book(true))
  api.get('/admin/overview',apiCall(async(req,res)=>{
    const data=await db.read(async q=>({
      ...await catalog(q,true),
      teachers:await q.all('SELECT * FROM instructors ORDER BY name'),
      rooms:await q.all('SELECT * FROM rooms ORDER BY name'),
      students:await q.all("SELECT "+publicFields+" FROM users WHERE role='student' ORDER BY name"),
      enrollments:await q.all('SELECT * FROM enrollments ORDER BY confirmed_at DESC')
    }))
    res.json(data)
  }))
  const write=fn=>apiCall(async(req,res)=>{
    const id=await db.write(q=>fn(q,req.body,req.params.id?integer(req.params.id):null))
    res.json({ok:true,id})
  })
  api.post('/admin/courses',write(saveCourse))
  api.patch('/admin/courses/:id',write(saveCourse))
  api.post('/admin/courses/:id/archive',write(async(q,b,id)=>{
    check(typeof b.archived==='boolean','Invalid archive selection.')
    check(await q.one('SELECT id FROM courses WHERE id=?',[id]),'Course not found.',404)
    if(b.archived)check(!await q.one("SELECT g.id FROM course_groups g JOIN class_meetings m ON g.id=m.group_id WHERE course_id=? AND g.state='published' AND m.end_utc>? LIMIT 1",[id,now()]),'Cancel active groups or wait until they end before archiving.',409)
    await q.run('UPDATE courses SET archived=? WHERE id=?',[Number(b.archived),id])
  }))
  api.post('/admin/groups',write((q,b)=>saveGroup(q,b,null,now())))
  api.patch('/admin/groups/:id',write((q,b,id)=>saveGroup(q,b,id,now())))
  api.post('/admin/groups/:id/cancel',write(async(q,b,id)=>{
    const g=await q.one("SELECT g.state,(SELECT MIN(start_utc) FROM class_meetings WHERE group_id=g.id) AS first_class FROM course_groups g WHERE id=?",[id])
    check(g&&(g.state==='draft'||(g.state==='published'&&g.first_class>now())),'This group cannot be cancelled.',409)
    await q.run("UPDATE course_groups SET state='cancelled' WHERE id=?",[id])
    await q.run("UPDATE enrollments SET status='cancelled',cancelled_at=? WHERE group_id=? AND status='confirmed'",[now(),id])
  }))
  api.post('/admin/instructors',write((q,b)=>q.run('INSERT INTO instructors(name) VALUES (?)',[text(b.name,80)])))
  api.post('/admin/rooms',write((q,b)=>q.run('INSERT INTO rooms(name,capacity) VALUES (?,?)',[text(b.name,60),integer(b.capacity,1,1000)])))
  api.patch('/admin/students/:id',write(async(q,b,id)=>{
    check(await q.one("SELECT id FROM users WHERE id=? AND role='student'",[id]),'Student not found.',404)
    await q.run("UPDATE users SET name=?,phone=? WHERE id=?",[text(b.name),phone(b.phone),id])
  }))
  api.use((req,res)=>res.status(404).json({error:'Endpoint not found.'}))
  app.use(express.static(publicDir,{index:false}))
  app.get('*',(req,res)=>res.sendFile(publicDir+'index.html'))
  app.use((err,req,res,next)=>{
    if(err.code==='ER_DUP_ENTRY'||err.message?.includes('UNIQUE constraint failed'))return res.status(409).json({error:'That email, name or group code is already in use.'})
    if(err.status>=400&&err.status<500)return res.status(err.status).json({error:err.type?'Invalid request body.':err.message})
    console.error('Request failed:',err.code||err.name)
    res.status(500).json({error:'We could not save or load this information. Please try again.'})
  })
  return app
}
