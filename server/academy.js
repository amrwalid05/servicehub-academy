import {check, text, integer, instant, DAY, overlap} from './rules.js'

export async function catalog(q,admin=false){
  const courses=await q.all('SELECT * FROM courses '+(admin?'':'WHERE archived=0 ')+' ORDER BY id')
  const groups=await q.all(`SELECT g.*,i.name AS teacher,r.name AS room,c.title,
    (SELECT COUNT(*) FROM enrollments e WHERE e.group_id=g.id AND e.status='confirmed') AS taken
    FROM course_groups g JOIN courses c ON c.id=g.course_id
    JOIN instructors i ON i.id=g.instructor_id JOIN rooms r ON r.id=g.room_id
    ${admin?'':"WHERE g.state='published' AND c.archived=0"} ORDER BY g.id`)
  const meetings=await q.all('SELECT group_id,start_utc,end_utc FROM class_meetings ORDER BY start_utc')
  const byGroup=new Map()
  for(const m of meetings){
    if(!byGroup.has(m.group_id))byGroup.set(m.group_id,[])
    byGroup.get(m.group_id).push(m)
  }
  for(const g of groups){
    g.meetings=byGroup.get(g.id)||[]
    g.remaining=g.seat_limit-g.taken
  }
  return {courses,groups}
}

export async function saveCourse(q,b,id){
  check(['Beginner','Intermediate','Advanced'].includes(b.level),'Choose a course level.')
  check(['js','sql','python','react','design','node','code'].includes(b.art),'Choose cover artwork.')
  const fields=[text(b.title,90),text(b.description,420),text(b.syllabus,1800).split(/[|\n]/).map(t=>t.trim()).filter(Boolean).join('|'),b.level,b.art]
  check(fields[2],'Add at least one syllabus topic.')
  if(!id)return q.run('INSERT INTO courses(title,description,syllabus,level,art) VALUES (?,?,?,?,?)',fields)
  check(await q.one('SELECT id FROM courses WHERE id=?',[id]),'Course not found.',404)
  await q.run('UPDATE courses SET title=?,description=?,syllabus=?,level=?,art=? WHERE id=?',[...fields,id])
  return id
}

export async function saveGroup(q,b,id,now){
  const state=b.state
  check(['published','draft'].includes(state),'Choose draft or published.')
  if(id)check((await q.one('SELECT state FROM course_groups WHERE id=?',[id]))?.state==='draft','Only drafts can be edited.',409)
  const code=text(b.code,24).toUpperCase()
  check(/^[A-Z0-9_-]+$/.test(code),'Use letters, numbers, underscores and hyphens in group codes.')
  const course=integer(b.course_id),teacher=integer(b.instructor_id),room=integer(b.room_id)
  const limit=integer(b.seat_limit,1,1000),fee=integer(b.fee_minor,0,100000000)
  check(await q.one('SELECT id FROM courses WHERE id=? AND archived=0',[course]),'Choose an active course.')
  check(await q.one('SELECT id FROM instructors WHERE id=?',[teacher]),'Instructor not found.')
  const roomRow=await q.one('SELECT capacity FROM rooms WHERE id=?',[room])
  check(roomRow&&roomRow.capacity>=limit,'Seat limit exceeds the room capacity.')
  check(Array.isArray(b.meetings)&&b.meetings.length>0&&b.meetings.length<=60,'Add between 1 and 60 meetings.')
  const meetings=b.meetings.map(m=>({start_utc:instant(m.start),end_utc:instant(m.end)})).sort((a,b)=>a.start_utc-b.start_utc)
  for(const [i,m] of meetings.entries()){
    check(m.start_utc>now&&m.end_utc>m.start_utc,'All classes must be in the future and end after they start.')
    check(i===0||!overlap(meetings[i-1],m),'Two lessons in this group overlap.',409)
    if(state==='published'){
      const clash=await q.one(`SELECT g.code FROM class_meetings m JOIN course_groups g ON g.id=m.group_id
        WHERE g.state='published' AND (g.room_id=? OR g.instructor_id=?) AND m.start_utc<? AND m.end_utc>? LIMIT 1`,[room,teacher,m.end_utc,m.start_utc])
      check(!clash,'The room or teacher is already booked for '+clash?.code+'.',409)
    }
  }
  const fields=[course,teacher,room,code,limit,fee,state]
  if(id){
    await q.run('UPDATE course_groups SET course_id=?,instructor_id=?,room_id=?,code=?,seat_limit=?,fee_minor=?,state=? WHERE id=?',[...fields,id])
    await q.run('DELETE FROM class_meetings WHERE group_id=?',[id])
  }else id=await q.run('INSERT INTO course_groups(course_id,instructor_id,room_id,code,seat_limit,fee_minor,state) VALUES (?,?,?,?,?,?,?)',fields)
  for(const m of meetings)await q.run('INSERT INTO class_meetings(group_id,start_utc,end_utc) VALUES (?,?,?)',[id,m.start_utc,m.end_utc])
  return id
}

export async function enroll(q,student,group,now){
  const g=await q.one(`SELECT g.*,c.archived,(SELECT MIN(start_utc) FROM class_meetings WHERE group_id=g.id) AS first_class
    FROM course_groups g JOIN courses c ON c.id=g.course_id WHERE g.id=?`,[group])
  check(g&&!g.archived&&g.state==='published','This group is unavailable.',409)
  check(await q.one("SELECT id FROM users WHERE role='student' AND id=?",[student]),'Student not found.',404)
  const previous=await q.one('SELECT id,status FROM enrollments WHERE student_id=? AND group_id=?',[student,group])
  if(previous?.status==='confirmed')return {id:previous.id,created:false}
  check(g.first_class>now,'Enrollment has closed.',409)
  const {n}=await q.one("SELECT COUNT(*) AS n FROM enrollments WHERE status='confirmed' AND group_id=?",[group])
  check(n<g.seat_limit,'This group is full. Choose another group.',409)
  const clash=await q.one(`SELECT g.code FROM enrollments e JOIN course_groups g ON e.group_id=g.id
    JOIN class_meetings a ON a.group_id=g.id JOIN class_meetings b ON b.group_id=?
    WHERE e.status='confirmed' AND e.student_id=? AND a.start_utc<b.end_utc AND b.start_utc<a.end_utc LIMIT 1`,[group,student])
  check(!clash,'Schedule conflict with '+clash?.code+'. Try another group.',409)
  if(previous){
    await q.run("UPDATE enrollments SET status='confirmed',cancelled_at=NULL,confirmed_at=?,fee_minor=? WHERE id=?",[now,g.fee_minor,previous.id])
    return {id:previous.id,created:false}
  }
  const id=await q.run("INSERT INTO enrollments(student_id,group_id,status,confirmed_at,fee_minor) VALUES (?,?,'confirmed',?,?)",[student,group,now,g.fee_minor])
  return {id,created:true}
}

export async function cancel(q,id,user,now){
  const row=await q.one('SELECT e.*,(SELECT MIN(start_utc) FROM class_meetings WHERE group_id=e.group_id) AS first_class FROM enrollments e WHERE e.id=?',[id])
  const admin=user.role==='admin'
  check(row&&(admin||row.student_id===user.id),'Enrollment not found.',404)
  if(row.status==='cancelled') return
  check(admin?row.first_class>now:row.first_class-now>=DAY,'The withdrawal deadline has passed.',409)
  await q.run("UPDATE enrollments SET status='cancelled',cancelled_at=? WHERE id=?",[now,id])
}
