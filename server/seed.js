import {randomBytes} from 'node:crypto'
import {passwordHash,DAY,local,instant} from './rules.js'

const courses=[
  ['JavaScript Basics','Beginner','js','Build interactive websites with the language of the browser.','Variables and functions|Arrays and objects|Events and the DOM|Build a quiz app'],
  ['SQL Essentials','Beginner','sql','Learn to query, join and organize data in a relational database.','Tables and relationships|Filtering and sorting|Joins and aggregates|Explore a sales dataset'],
  ['Python Fundamentals','Beginner','python','Turn repetitive tasks into small, reliable Python programs.','Types and control flow|Lists and functions|Reading files|Automate a report'],
  ['React Development','Intermediate','react','Create a searchable interface from reusable components.','Components and props|State and events|Data fetching|Ship a course browser'],
  ['UI Design with Figma','Beginner','design','Turn sketches into an interactive mobile prototype.','Wireframes|Typography and color|Components and layouts|Prototype and test'],
  ['Node.js APIs','Advanced','node','Design a REST API and connect it to a database.','Express routes|Database access|Authorization|Integration tests']
]
export const demos={admin:'admin@orbit.example',student:'student@orbit.example',password:'OrbitDemo!2027'}

export async function initialize(db,{demo,now=Date.now()}){
  if(!demo) return
  if(await db.read(q=>q.one('SELECT id FROM schema_versions WHERE id=1'))) return
  const [testHash,unusable]=await Promise.all([passwordHash(demos.password),passwordHash(randomBytes(32).toString('hex'))])
  await db.write(async q=>{
    if(await q.one('SELECT id FROM schema_versions WHERE id=1'))return
    if(await q.one('SELECT id FROM users LIMIT 1') || await q.one('SELECT id FROM courses LIMIT 1'))throw Error('Use a new database for the demo.')
    const account=(name,email,role,hash)=>q.run("INSERT INTO users (name,email,role,password_hash,created_at) VALUES (?,?,?,?,?)",[name,email,role,hash,now])
    await account('Laila Mansour',demos.admin,'admin',testHash)
    const main=await account('Mariam Ali',demos.student,'student',testHash)
    const people=[]
    for(const name of ['Nour Nabil','Omar Ibrahim','Farah Aziz','Yara Tarek','Hana Ahmed','Karim Fathy','Nada Khaled','Mina Adel','Laila Sameh','Adam Fares','Ali Hassan','Malak Maher','Rana Said','Mostafa Ashraf','Amr Nader','Aya Karim','Hany Ali','Malek Ahmed','Dina Amin','Sarah Gamal','Youssef Sherif','Sami Hatem','Mayar Salah','Amal Sherif','Amira Walid','Zeina Mohamed','Ziad Mostafa','Leila Fady','Hazem Kamel','Ahmed Rami','Rami Taher','Fady Rashid']){
      people.push(await account(name,'learner'+(people.length+1)+'@orbit.example','student',unusable))
    }
    const teachers=[],rooms=[],ids=[]
    for(const name of ['Salma Adel','Omar Farid','Yasmin Fawzy','Hassan Reda','Jana Emad'])teachers.push(await q.run('INSERT INTO instructors (name) VALUES (?)',[name]))
    for(const [name,size] of [['Lab 1',12],['Lab 2',10],['Studio 1',16]]) rooms.push(await q.run('INSERT INTO rooms (name,capacity) VALUES (?,?)',[name,size]))
    for(const course of courses) ids.push(await q.run('INSERT INTO courses (title,level,art,description,syllabus) VALUES (?,?,?,?,?)',course))
    // Start the preview at the next Saturday at least two weeks away.
    const base=Date.parse(local(now).slice(0,10)+'T00:00Z')+14*DAY
    const sat=base+(6-new Date(base).getUTCDay())*DAY
    async function add(code,course,teacher,room,size,fee,start,hour,students){
      const price=fee*100
      const id=await q.run("INSERT INTO course_groups(code,course_id,instructor_id,room_id,seat_limit,fee_minor,state) VALUES (?,?,?,?,?,?,'published')",[code,ids[course],teachers[teacher],rooms[room],size,price])
      for(const offset of [0,2,7,9]){
        const date=new Date(sat+(start+offset)*DAY).toISOString().slice(0,10)
        const time=h=>instant(date+'T'+String(h).padStart(2,'0')+':00')
        await q.run('INSERT INTO class_meetings(group_id,start_utc,end_utc) VALUES (?,?,?)',[id,time(hour),time(hour+2)])
      }
      for(const student of students) await q.run("INSERT INTO enrollments(student_id,group_id,status,fee_minor,confirmed_at) VALUES (?,?,'confirmed',?,?)",[student,id,price,now])
    }
    await add('JS-A',0,0,0,12,1200,0,10,people.slice(0,12))
    await add('JS-B',0,0,0,12,1200,0,18,people.slice(12,23))
    await add('SQL-A',1,1,1,10,900,2,17,[main,...people.slice(23,28)])
    await add('PY-A',2,2,2,16,1400,1,15,people.slice(4,12))
    await add('PY-B',2,2,2,16,1400,14,10,people.slice(25,31))
    await add('RE-A',3,3,0,12,1800,16,18,people.slice(12,21))
    await add('UX-A',4,4,2,16,1500,4,14,people.slice(10,20))
    await add('ND-A',5,3,1,10,1950,21,10,people.slice(16,23))
    await q.run('INSERT INTO schema_versions(id) VALUES (1)')
  })
}
