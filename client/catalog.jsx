import {Icon,Link,Search,Select,Modal,Tag,Schedule,Empty,Notice,levels,useApp,useState,useAction,money,groupState,available,date,clock,first,last,slot,DAY,request} from './ui.js'

function CourseCard({course,groups,saved,toggle}){
 const {now}=useApp()
 const opts=groups.filter(g=>available(g,now))
 const pick=opts[0]||groups[0]
 const classes=pick?.meetings.length
 const fees=(opts.length?opts:groups).map(g=>g.fee_minor)
 return <article className="course">
  <div className={'cover '+course.art}><img alt="" src={'/art/'+course.art+'.svg'}/>
   <button aria-label={(saved?'Remove bookmark for ':'Bookmark ')+course.title} aria-pressed={saved} title={saved?'Remove bookmark':'Save course'} className="save" onClick={()=>toggle(course.id)}><Icon name="Bookmark" size={19} filled={saved}/></button>
  </div>
  <div className="course-content">
   <div className="flex items-center gap-3 meta"><Tag>{course.level}</Tag>{classes>0&&<span className="flex items-center gap-2"><Icon name="CalendarDays" size={16}/>{classes} {classes===1?'class':'classes'}</span>}</div>
   <h3><Link className="card-link" to={'/courses/'+course.id}>{course.title}</Link></h3>
   <p>{course.description}</p>
   <div className="price flex items-center justify-between gap-2"><strong>{pick?((new Set(fees).size>1?'From ':'')+money(Math.min(...fees))):'Coming soon'}</strong>
   <span>{opts.length?'View groups ('+opts.length+' open)':groups.length?'No open seats':'View course'}</span></div>
  </div>
 </article>
}

export function Catalog({savedOnly=false}){
 const {courses,groups,now,saved,toggle,filters,setFilters}=useApp()
 const {query,level,availability,layout}=filters
 const change=patch=>setFilters({...filters,...patch})
 const visible=courses.filter(c=>{
   if(savedOnly&&!saved.includes(c.id))return false
   const matches=groups.filter(g=>g.course_id===c.id)
   const free=matches.some(g=>available(g,now))
   const fields=[c.title,c.level,c.description,c.syllabus,...matches.map(g=>g.teacher)].join(' ').toLowerCase()
   return fields.includes(query.trim().toLowerCase())&&(!level||level===c.level)&&(!availability||(availability==='open'?free:!free))
 })
 const filtersOn=query||level||availability
 return <>
  {!savedOnly&&<section className="hero"><div className="wrap hero-inner">
   <div className="intro">
    <div className="eyebrow flex items-center gap-2"><span/>IN-PERSON COURSES IN CAIRO</div>
    <h1>Explore <em>courses</em></h1>
    <p>Learn in small groups. Find a class that fits your schedule.</p>
    <Search label="Search courses, topics or instructors" value={query} onChange={e=>change({query:e.target.value})}/>
   </div>
   <img className="hero-art" src="/art/hero.svg" alt=""/>
  </div></section>}
  <section className="wrap catalog">
   {savedOnly&&<><h1>Saved courses</h1><p>Your bookmarks on this device.</p><Search label="Search saved courses" value={query} onChange={e=>change({query:e.target.value})}/></>}
   <div className="toolbar flex items-center justify-between gap-3 flex-wrap">
    <h2 className="flex items-center gap-3">{filtersOn?'Search results':savedOnly?'Bookmarks':'All courses'} <span className="count" aria-live="polite">{visible.length}</span></h2>
    <div className="filters flex items-center gap-3">
     <Select label="Level" value={level} onChange={e=>change({level:e.target.value})}><option value="">All levels</option>{levels.map(l=><option key={l}>{l}</option>)}</Select>
     <Select label="Availability" value={availability} onChange={e=>change({availability:e.target.value})}><option value="">Availability</option><option value="open">Open seats</option><option value="closed">Unavailable</option></Select>
     <div className="switch flex">{['grid','list'].map(l=><button key={l} className="iconbtn" aria-label={l+' view'} aria-pressed={layout===l} onClick={()=>change({layout:l})}><Icon name={l==='grid'?'LayoutGrid':'List'} size={18}/></button>)}</div>
    </div>
   </div>
   {visible.length?<div className={'cards '+layout}>{visible.map(c=><CourseCard key={c.id} course={c} saved={saved.includes(c.id)} toggle={toggle} groups={groups.filter(g=>g.course_id===c.id)}/>)}</div>:
   <Empty title={filtersOn?'No matching courses':savedOnly?'No saved courses yet':'No courses yet'} detail={filtersOn?'Try a different keyword or change your filters.':savedOnly?'Select the bookmark on a course to save it here.':'Check back when the academy publishes a course.'}>
      {filtersOn?<button className="btn" onClick={()=>change({query:'',level:'',availability:''})}>Clear filters</button>:savedOnly&&<Link className="btn" to="/">Explore courses</Link>}
   </Empty>}
  </section>
 </>
}

function ConfirmSeat({group,close}){
 const {run,busy,error}=useAction()
 const {refresh,go}=useApp()
 const [done,setDone]=useState(null)
 async function confirm(){
   try{const result=await request('/enrollments',{group_id:group.id});setDone(result.id)}
   finally{await refresh()}
 }
 return <Modal title={done?'You’re enrolled!':'Confirm enrollment'} close={close}>
   {done?<><p>Your seat in <b>{group.code}</b> is confirmed. Reference #{done}. Please pay {money(group.fee_minor)} at the center.</p><button className="btn w-full" onClick={()=>go('/learning')}>View my schedule</button></>:
   <><p>{group.title} · {group.code} · {group.room}</p><Schedule group={group}/><p>All times are in Cairo. Pay <strong>{money(group.fee_minor)}</strong> at the center for the full course. Withdraw until {date(first(group)-DAY)} at {clock(first(group)-DAY)}.</p>
     <Notice error={error}/><button disabled={busy} className="btn w-full" onClick={()=>run(confirm)}>{busy?'Reserving…':'Confirm my seat'}</button></>}
 </Modal>
}

export function Detail({id}){
 const {courses,groups,query,user,now,my,go,auth,saved,toggle}=useApp()
 const [confirm,setConfirm]=useState(null),[openOnly,setOpenOnly]=useState(false)
 const c=courses.find(c=>c.id===id)
 if(!c)return <Empty title="Course not found"><Link className="btn" to="/">Browse courses</Link></Empty>
 const list=groups.filter(g=>g.course_id===id)
 const selected=Number(query.get('group'))
 const current=list.find(g=>g.id===selected)
 const filtered=list.filter(g=>!openOnly||available(g,now))
 const path='/courses/'+id
 return <section className="wrap page">
  <Link to="/" className="back"><Icon name="ChevronLeft" size={16}/> All courses</Link>
  <div className="details">
   <article><div className={'cover '+c.art}><img src={'/art/'+c.art+'.svg'} alt=""/></div>
    <div className="flex items-center justify-between gap-2"><Tag>{c.level}</Tag><button className="link flex items-center gap-2" onClick={()=>toggle(id)}><Icon name="Bookmark" size={17} filled={saved.includes(id)}/>{saved.includes(id)?'Saved':'Save course'}</button></div>
    <h1>{c.title}</h1><p>{c.description}</p>
    <h3>What you’ll learn</h3><ul className="topics">{c.syllabus.split('|').map((s,i)=><li key={i}><Icon name="Check" size={17}/>{s}</li>)}</ul>
   </article>
   <div><div className="flex items-center flex-wrap gap-3 justify-between"><h2>Choose a group</h2><label className="check"><input type="checkbox" checked={openOnly} onChange={e=>setOpenOnly(e.target.checked)}/> Open only</label></div>
   <p>All classes are in person. Times are shown in Cairo time.</p>
   {selected>0&&!current&&<Notice error="That group is no longer available. Choose a different group."/>}
   {filtered.map(g=>{
     const status=groupState(g,now),isOpen=status==='Open',expanded=current?.id===g.id
     const enrolled=my.some(e=>e.group_id===g.id&&e.status==='confirmed')
     return <article className={'panel option '+(expanded?'selected':'')} key={g.id}>
      <div className="flex items-center justify-between gap-2"><h3>Group {g.code}</h3><Tag>{enrolled?'Enrolled':status}</Tag></div>
      <p className="line"><Icon name="UserRound"/>{g.teacher} · {g.room}</p>
      <p className="line"><Icon name="CalendarDays"/>{date(first(g))} · {slot(g.meetings[0])}</p>
      <p className="line"><Icon name="Users"/>{g.remaining} of {g.seat_limit} seats left · {money(g.fee_minor)}</p>
      {expanded&&<Schedule group={g}/>}
      <div className="flex items-center justify-between flex-wrap gap-2">
       <button className="link" aria-expanded={expanded} onClick={()=>go(expanded?path:path+'?group='+g.id,false)}>{expanded?'Hide dates':'See all '+g.meetings.length+' dates'}</button>
       {enrolled?<Link className="btn small" to="/learning">My learning</Link>:user?.role==='admin'?<Link to={'/admin/groups?group='+g.id} className="btn small">Manage</Link>:<button disabled={!isOpen} className="btn small" onClick={()=>{go(path+'?group='+g.id,false);user?setConfirm(g):auth('login')}}>{isOpen?(user?'Reserve seat':'Sign in to enroll'):status}</button>}
      </div>
     </article>
   })}
   {!filtered.length&&<Empty title={list.length?'No open groups':'No groups scheduled'} detail="Try another course or check back later."/>}
   </div>
  </div>
  {confirm&&<ConfirmSeat group={confirm} close={()=>setConfirm(null)}/>}
 </section>
}

export function Learning(){
 const {my,user,auth,refresh,now}=useApp()
 const [target,setTarget]=useState(null)
 const {error,busy,run}=useAction()
 if(!user)return <Empty title="Your learning schedule" detail="Sign in to view your classes and manage your enrollments."><button className="btn" onClick={()=>auth('login')}>Sign in</button></Empty>
 if(user.role==='admin')return <Empty title="Admin workspace"><Link className="btn" to="/admin">Open dashboard</Link></Empty>
 const active=my.filter(e=>e.status==='confirmed'&&last(e.group)>now)
 const history=my.filter(e=>!active.includes(e))
 const meetings=active.flatMap(e=>e.group.meetings.filter(m=>m.end_utc>now).map(m=>({...m,g:e.group}))).sort((a,b)=>a.start_utc-b.start_utc)
 return <section className="wrap page"><h1>My learning</h1><p>Welcome, {user.name}. Your class times are shown in Cairo time.</p>
 <div className="details learning"><div><h2>Upcoming classes</h2>
 {meetings.length?<div className="panel">{meetings.map(m=><div key={m.start_utc} className="meeting"><div><strong>{date(m.start_utc)}</strong><small>{slot(m)}</small></div><div><b>{m.g.title}</b><small>{m.g.code} · {m.g.room} · {m.g.teacher}</small></div></div>)}</div>:<Empty title="No upcoming classes"><Link to="/" className="btn">Find a course</Link></Empty>}
 </div>
 <div><h2>My enrollments</h2>{[...active,...history].map(e=><article className="panel" key={e.id}><div className="flex items-center justify-between gap-2"><h3>{e.group.title}</h3><Tag>{e.status==='cancelled'?'Cancelled':last(e.group)<=now?'Ended':'Enrolled'}</Tag></div>
 <p>{e.group.code} · {money(e.fee_minor)} · Reference #{e.id}</p>
 {active.includes(e)?(first(e.group)-now>=DAY?<><small>Withdraw by {date(first(e.group)-DAY)}, {clock(first(e.group)-DAY)}</small><button className="link danger" onClick={()=>setTarget(e)}>Withdraw</button></>:<small>Self-service withdrawal has closed.</small>):e.status==='cancelled'&&available(e.group,now)&&<Link className="link" to={'/courses/'+e.group.course_id+'?group='+e.group.id}>View group</Link>}
 </article>)}{!my.length&&<p>Your confirmed groups will appear here.</p>}</div></div>
 {target&&<Modal title={'Withdraw from '+target.group.code+'?'} close={()=>setTarget(null)}><p>Your place will be released and these classes will leave your timetable.</p><Notice error={error}/><button className="btn negative" disabled={busy} onClick={()=>run(async()=>{await request('/enrollments/'+target.id+'/cancel',{});await refresh();setTarget(null)})}>Confirm withdrawal</button></Modal>}
 </section>
}
