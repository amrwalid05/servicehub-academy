import {useState,useApp,Icon,Link,Tag,Empty,Modal,Schedule,Notice,Select,Search,Input,levels,date,money,groupState,available,first,last,slot,wall,form,request,useAction} from './ui.js'

const pages=[['overview','ChartColumn','Overview'],['courses','BookOpen','Courses'],['groups','CalendarDays','Groups'],['students','Users','Students'],['resources','Building2','Rooms & teachers']]
function EditDialog({item,close}){
 const {admin,refresh}=useApp()
 const {run,busy,error}=useAction()
 const {kind,row={},title}=item
 const [dates,setDates]=useState(()=>row.meetings?.map(m=>({start:wall(m.start_utc),end:wall(m.end_utc)}))||[{start:'',end:''}])
 const [state,setState]=useState('draft')
 const save=async data=>{
   let route='/admin/'+kind,method='POST'
   if(row.id){route+='/'+row.id;method='PATCH'}
   if(kind==='groups'){
     data.meetings=dates;data.fee_minor=Math.round(Number(data.fee)*100);data.state=state
   }
   await request(route,data,method)
   await refresh()
   close()
 }
 function choice(label,key,list,format){
   return <label className="field">{label}<Select label={label} name={key} defaultValue={row[key]||''} required>
    <option value="" disabled>Select {label.toLowerCase()}</option>{list.map(i=><option key={i.id} value={i.id}>{format(i)}</option>)}
   </Select></label>
 }
 return <Modal title={title} close={close} wide={kind==='groups'}>
  <form className="stack" onSubmit={e=>{e.preventDefault();const data=form(e);run(()=>save(data))}}>
   {kind==='courses'&&<>
    <Input label="Course title" name="title" maxLength={90} defaultValue={row.title}/>
    <div className="pair"><label className="field">Level<Select name="level" label="Level" defaultValue={row.level}>{levels.map(s=><option key={s}>{s}</option>)}</Select></label>
    <label className="field">Cover<Select label="Cover" name="art" defaultValue={row.art||'code'}>{Object.entries({js:'JavaScript',sql:'Database',python:'Python',node:'Node.js',react:'React',design:'Design',code:'Programming'}).map(([a,l])=><option key={a} value={a}>{l}</option>)}</Select></label></div>
    <label className="field">Description<textarea name="description" required rows="3" maxLength={420} defaultValue={row.description}/></label>
    <label className="field">Syllabus, one topic per line<textarea name="syllabus" required rows="4" maxLength={1800} defaultValue={row.syllabus?.split('|').join('\n')}/></label>
   </>}
   {kind==='students'&&<><Input label="Student name" name="name" defaultValue={row.name}/><Input label="Phone" required={false} name="phone" type="tel" defaultValue={row.phone}/></>}
   {kind==='rooms'&&<><Input label="Room name" name="name" maxLength={60}/><Input label="Capacity" type="number" min={1} max={1000} name="capacity"/></>}
   {kind==='instructors'&&<Input label="Teacher name" maxLength={80} name="name"/>}
   {kind==='enrollments'&&<>
     {choice('Student','student_id',admin.students,s=>s.name+' · '+s.email)}
     {choice('Group','group_id',admin.groups.filter(g=>available(g,Date.now())),g=>g.code+' · '+g.title+' ('+g.remaining+' left)')}
   </>}
   {kind==='groups'&&<>
    <div className="pair">{choice('Course','course_id',admin.courses.filter(c=>!c.archived),c=>c.title)}<Input label="Group code" name="code" placeholder="JS-C" defaultValue={row.code} maxLength={24}/></div>
    <div className="pair">{choice('Teacher','instructor_id',admin.teachers,t=>t.name)}{choice('Room','room_id',admin.rooms,r=>r.name+' · '+r.capacity+' seats')}</div>
    <div className="pair"><Input label="Seat limit" type="number" min={1} max={1000} name="seat_limit" defaultValue={row.seat_limit}/><Input label="Total fee (EGP)" type="number" min="0" step=".01" max={1000000} name="fee" defaultValue={row.id?row.fee_minor/100:undefined}/></div>
    <strong>Class dates · Cairo time</strong>
    {dates.map((m,i)=><div key={i} className="dates">{['start','end'].map(k=>
      <Input key={k} label={k==='start'?'Start':'End'} type="datetime-local" value={m[k]} onChange={e=>{
       const v=e.target.value
       setDates(dates.map((x,j)=>j===i?{...x,[k]:v}:x))
      }}/>)}
      <button className="iconbtn" type="button" aria-label="Remove date" disabled={dates.length===1} onClick={()=>setDates(dates.filter((_,j)=>j!==i))}><Icon name="Trash2"/></button></div>)}
    <button className="link" disabled={dates.length>=60} type="button" onClick={()=>setDates([...dates,{start:'',end:''}])}>Add another class</button>
    <label className="field">Publication<Select label="Publication" value={state} onChange={e=>setState(e.target.value)}><option value="draft">Save as draft</option><option value="published">Publish and open enrollment</option></Select></label>
    {state==='published'&&<small>Publishing locks the schedule and fee. Review every date before saving.</small>}
   </>}
   <Notice error={error}/>
   <button disabled={busy} className="btn">{busy?'Saving…':kind==='groups'&&state==='published'?'Publish group':kind==='enrollments'?'Enroll student':'Save'}</button>
  </form>
 </Modal>
}

function Confirm({item,close}){
 const {refresh}=useApp(),{run,busy,error}=useAction()
 return <Modal title={item.title} close={close}><p>{item.detail}</p><Notice error={error}/><div className="flex gap-3 justify-between"><button className="btn outline" onClick={close}>Go back</button><button className="btn negative" disabled={busy} onClick={()=>run(async()=>{await request(item.path,item.body||{});await refresh();close()})}>Confirm</button></div></Modal>
}
function Table({cols,children}){
 const rows=React.Children.map(children,row=>React.cloneElement(row,{},React.Children.map(row.props.children,(cell,index)=>React.cloneElement(cell,{'data-label':cols[index]}))))
 return <div className="table-scroll" tabIndex={0}><table><thead><tr>{cols.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{rows}</tbody></table></div>
}
function EnrollmentTable({items,student,show}){
 const {admin,now}=useApp()
 return items.length?<Table cols={[student?'Group':'Student','Ref','Fee','Status','Action']}>
  {items.map(e=>{
    const g=admin.groups.find(g=>g.id===e.group_id)
    const person=admin.students.find(s=>s.id===e.student_id)
    return <tr key={e.id}><td><strong>{student?g.code:person.name}</strong><small>{student?g.title:person.email}</small></td><td>#{e.id}</td><td>{money(e.fee_minor)}</td><td><Tag>{e.status==='confirmed'?'Enrolled':'Cancelled'}</Tag></td><td>{e.status==='confirmed'&&first(g)>now?<button className="link danger" onClick={()=>show({kind:'confirm',title:'Cancel enrollment?',detail:'Release '+person.name+'’s seat in '+g.code+'?',path:'/enrollments/'+e.id+'/cancel'})}>Withdraw</button>:'—'}</td></tr>
  })}
 </Table>:<p>No enrollments for this selection.</p>
}
function Overview({groups}){
 const {admin}=useApp()
 const active=groups.filter(g=>g.state==='published')
 const seats=active.reduce((n,g)=>n+g.seat_limit,0)
 const taken=active.reduce((n,g)=>n+g.taken,0)
 const people=new Set(admin.enrollments.filter(e=>e.status==='confirmed'&&active.some(g=>e.group_id===g.id)).map(e=>e.student_id))
 return <>
  <div className="stats">{[['Students enrolled',people.size],['Published groups',active.length],['Seats filled',taken+' / '+seats],['Occupancy',(seats?Math.round(taken/seats*100):0)+'%']].map(([s,v])=><div key={s} className="panel"><small>{s}</small><strong>{v}</strong></div>)}</div>
  <div className="panel"><h3>Seat utilization by group</h3><p>Confirmed enrollments compared with available capacity.</p>
   {active.map(g=><Link className="chart" to={'/admin/groups?group='+g.id} key={g.id}><b>{g.code}</b><progress aria-label={g.title+' '+g.code} max={g.seat_limit} value={g.taken}/><span>{g.taken} / {g.seat_limit}</span></Link>)}
   {!active.length&&<p>No published groups match your filters.</p>}
  </div>
 </>
}

export function Admin(){
 const {admin,now,page,query,go,auth,user}=useApp()
 const [modal,show]=useState(null),[term,setTerm]=useState(''),[course,setCourse]=useState(''),[since,setSince]=useState(''),[state,setState]=useState('')
 const close=()=>show(null)
 if(!admin)return <Empty title="Administrator access required">{!user?<button className="btn" onClick={()=>auth('login')}>Sign in</button>:<Link className="btn" to="/">Back to courses</Link>}</Empty>
 const section=pages.find(p=>page.split('/')[2]===p[0])||pages[0]
 const tab=section[0],overview=tab==='overview'
 const group=admin.groups.find(g=>g.id===Number(query.get('group')))
 const student=admin.students.find(s=>s.id===Number(query.get('student')))
 const match=s=>s.toLowerCase().includes(term.trim().toLowerCase())
 const groups=admin.groups.filter(g=>(!course||g.course_id===Number(course))&&(!since||wall(first(g)).slice(0,10)>=since)&&(!state||state===groupState(g,now))&&match(g.code+' '+g.title+' '+g.teacher))
 const people=admin.students.filter(s=>match(s.name+' '+s.email))
 const courses=admin.courses.filter(c=>match(c.title))
 const edit=(kind,title,row)=>show({kind,title,row})
 const add=(kind,title,row)=><button className="btn small" onClick={()=>edit(kind,title,row)}><Icon name="Plus" size={17}/>{title}</button>
 return <section className="wrap admin">
  <aside><small>ADMIN WORKSPACE</small>{pages.map(([id,ic,l])=><Link key={id} className={id===tab?'active':''} to={'/admin/'+id}><Icon name={ic}/>{l}</Link>)}</aside>
  <div className="min-w-0">
   <div className="flex items-center justify-between gap-3 flex-wrap"><h1>{section[2]}</h1><div className="flex gap-2 flex-wrap">
   {tab==='courses'&&add('courses','New course')}
   {tab==='groups'&&add('groups','New group')}
   {(tab==='students'||tab==='groups'||overview)&&add('enrollments','Enroll student',group?{group_id:group.id}:student?{student_id:student.id}:{})}
   </div></div>
   {tab!=='resources'&&<div className="adminfilters flex gap-2 flex-wrap items-center">
    {!overview&&<Search label={'Search '+tab} value={term} onChange={e=>setTerm(e.target.value)}/>}
    {(tab==='groups'||overview)&&<>
    <Select label="Filter by course" value={course} onChange={e=>setCourse(e.target.value)}><option value="">All courses</option>{admin.courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</Select>
    {tab==='groups'&&<Select label="Status" value={state} onChange={e=>setState(e.target.value)}><option value="">All statuses</option>{['Open','Full','Draft','Started','Ended','Cancelled'].map(s=><option key={s}>{s}</option>)}</Select>}
    <label className="flex items-center gap-2">Starts from <input type="date" value={since} onChange={e=>setSince(e.target.value)}/></label></>}
    {(term||course||since||state)&&<button className="link" onClick={()=>{setTerm('');setCourse('');setSince('');setState('')}}>Reset</button>}
   </div>}
   {overview&&<Overview groups={groups}/>}
   {tab==='courses'&&<>
    <Table cols={['Course','Level','Status','Actions']}>{courses.map(c=><tr key={c.id}><td><strong>{c.title}</strong></td><td>{c.level}</td><td>{c.archived?'Archived':'Active'}</td><td><div className="flex gap-3"><button className="link" onClick={()=>edit('courses','Edit course',c)}>Edit</button><button className="link" onClick={()=>show({kind:'confirm',title:c.archived?'Restore course?':'Archive course?',detail:c.title+' will be '+(c.archived?'listed again.':'hidden from the catalog. Enrollment history stays intact.'),path:'/admin/courses/'+c.id+'/archive',body:{archived:!c.archived}})}>{c.archived?'Restore':'Archive'}</button></div></td></tr>)}</Table>
    {!courses.length&&<p>No matching courses.</p>}</>}
   {tab==='groups'&&<>
    {group&&<div className="panel"><div className="flex justify-between items-center"><h3>{group.code} · {group.title}</h3><button onClick={()=>go('/admin/groups')} className="iconbtn" aria-label="Close group"><Icon name="X"/></button></div>
     <p>{group.teacher} · {group.room} · {money(group.fee_minor)} · Cairo time</p><Schedule group={group}/>
     <h3>Roster &amp; history</h3>
     <EnrollmentTable items={admin.enrollments.filter(e=>e.group_id===group.id)} show={show}/>
    </div>}
    <Table cols={['Group','First class','Seats','Status','Actions']}>{groups.map(g=><tr key={g.id}>
      <td><button className="link" onClick={()=>go('/admin/groups?group='+g.id)}>{g.code}</button><small>{g.title}</small></td>
      <td>{date(first(g))}<small>{slot(g.meetings[0])}</small></td><td>{g.taken} / {g.seat_limit}</td>
      <td><Tag>{groupState(g,now)}</Tag></td>
      <td><div className="flex gap-3 flex-wrap">{g.state==='draft'?<button className="link" onClick={()=>edit('groups','Edit draft',g)}>Edit</button>:<button className="link" onClick={()=>go('/admin/groups?group='+g.id)}>Roster</button>}
       {g.state!=='cancelled'&&(first(g)>now||g.state==='draft')&&<button className="link danger" onClick={()=>show({kind:'confirm',title:'Cancel '+g.code+'?',detail:'All confirmed seats in this group will be cancelled. This cannot be undone.',path:'/admin/groups/'+g.id+'/cancel'})}>Cancel</button>}</div></td>
    </tr>)}</Table>{!groups.length&&<p>No matching groups.</p>}</>}
   {tab==='students'&&<>
    {student&&<div className="panel"><div className="flex items-center justify-between"><h3>{student.name} · History</h3><button onClick={()=>go('/admin/students')} className="iconbtn" aria-label="Close student"><Icon name="X"/></button></div><EnrollmentTable student items={admin.enrollments.filter(e=>e.student_id===student.id)} show={show}/></div>}
    <Table cols={['Name','Contact','Actions']}>{people.map(s=><tr key={s.id}><td><strong>{s.name}</strong></td><td>{s.email}<small>{s.phone}</small></td><td><div className="flex gap-3"><button className="link" onClick={()=>go('/admin/students?student='+s.id)}>History</button><button className="link" onClick={()=>edit('students','Edit student',s)}>Edit</button></div></td></tr>)}</Table>{!people.length&&<p>No matching students.</p>}</>}
   {tab==='resources'&&<div className="pair">
    <div className="panel"><h3>Rooms</h3>{admin.rooms.map(r=><p key={r.id}>{r.name} · {r.capacity} seats</p>)}{add('rooms','Add room')}</div>
    <div className="panel"><h3>Teaching team</h3>{admin.teachers.map(t=><p key={t.id}>{t.name}</p>)}{add('instructors','Add teacher')}</div>
   </div>}
  </div>
  {modal&&(modal.kind==='confirm'?<Confirm item={modal} close={close}/>:<EditDialog item={modal} close={close}/>)}
 </section>
}
