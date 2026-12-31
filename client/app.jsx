import {useState,useEffect,useRef,Context,useApp,Link,Logo,Icon,Modal,Input,Notice,Empty,useAction,request,form} from './ui.js'
import {Catalog,Detail,Learning} from './catalog.js'
import {Admin} from './admin.js'

function Auth({mode}){
 const {auth,demo,refresh,go}=useApp()
 const {error,run,busy}=useAction(), [reveal,setReveal]=useState(false)
 const reg=mode==='register'
 const submit=data=>run(async()=>{
   const person=await request('/auth/'+mode,data)
   auth(null)
   await refresh()
   if(person.role==='admin')go('/admin')
 })
 return <Modal title={reg?'Create your account':'Sign in to Orbit'} close={()=>auth(null)}>
  <form className="stack" onSubmit={e=>{e.preventDefault();submit(form(e))}}>
   {reg&&<Input label="Full name" name="name" maxLength={100} autoComplete="name"/>}
   <Input label="Email address" name="email" type="email" autoComplete="email" maxLength={190}/>
   <label className="field">Password<div className="relative"><input required type={reveal?'text':'password'} placeholder={reg?'At least 10 characters':''} minLength={10} maxLength={128} name="password" autoComplete={reg?'new-password':'current-password'}/><button type="button" aria-label={reveal?'Hide password':'Show password'} className="reveal iconbtn" onClick={()=>setReveal(!reveal)}><Icon name={reveal?'EyeOff':'Eye'}/></button></div></label>
   <Notice error={error}/><button className="btn" disabled={busy}>{busy?'Please wait…':reg?'Create account':'Sign in'}</button>
  </form>
  <p className="text-center">{reg?'Already registered?':'New to Orbit?'} <button className="link" onClick={()=>auth(reg?'login':'register')}>{reg?'Sign in':'Create account'}</button></p>
  {!reg&&demo&&<div className="demobox"><strong>Try a demo account</strong><div className="flex gap-2">{['student','admin'].map(role=><button className="btn outline flex-1" disabled={busy} key={role} onClick={()=>submit({email:demo[role],password:demo.password})}>{role==='admin'?'Admin demo':'Student demo'}</button>)}</div></div>}
 </Modal>
}
function Header(){
 const {user,page,go,auth,refresh}=useApp()
 const [menu,setMenu]=useState(false)
 const admin=user?.role==='admin'
 const logout=async()=>{await request('/auth/logout',{});await refresh();go('/')}
 const nav=[['/','Courses'],['/saved','Saved'],admin?['/admin','Dashboard']:['/learning','My learning'],['/about','About']]
 return <header><div className="wrap nav flex items-center justify-between">
  <Logo/>
  <div className={'navgroup '+(menu?'expanded':'')} onClick={()=>setMenu(false)}>
  <nav>{nav.map(([to,l])=><Link key={to} to={to} aria-current={(to==='/'?(page==='/'||page.startsWith('/courses/')):page.startsWith(to))?'page':undefined}>{l}</Link>)}</nav>
  <div className="account flex items-center gap-3">{user?<><Link to={admin?'/admin':'/learning'} className="identity"><span>{user.name[0].toUpperCase()}</span>{user.name.split(' ')[0]}</Link><button onClick={logout} className="iconbtn" aria-label="Sign out" title="Sign out"><Icon name="LogOut"/></button></>:<><button className="signin" onClick={()=>auth('login')}>Sign in</button><button className="btn" onClick={()=>auth('register')}>Create account</button></>}</div>
  </div>
  <button className="iconbtn mobile" aria-label="Menu" aria-expanded={menu} onClick={()=>setMenu(!menu)}><Icon name={menu?'X':'Menu'} size={25}/></button>
 </div></header>
}
function About(){return <section className="wrap page"><div className="details">
 <div><h1>Orbit Academy</h1><p>Learn technology in small, instructor-led groups in Cairo. Each group has a fixed schedule and a set of hands-on classes. Choose your group, reserve one seat and see your timetable in My learning.</p>
 <h2>Before you enroll</h2><p>Fees cover every class in a group. Pay at the center. You can withdraw through My learning until 24 hours before the first class. Contact the office if you need help closer to the start.</p>
 <Link to="/" className="btn">Browse courses</Link></div>
 <div className="panel"><h2>Visit the center</h2><p className="line"><Icon name="MapPin"/>12 Orbit Square, Cairo, Egypt</p><p className="line"><Icon name="Clock3"/>Saturday – Thursday, 09:00 – 21:00</p><p className="line"><Icon name="Mail"/>office@orbit.example</p><small>Orbit Academy is a fictional center for this portfolio project. These contact details are examples.</small></div>
 </div></section>}
function initialBookmarks(){try{return JSON.parse(localStorage.getItem('orbit-saved')||'[]').filter(Number.isInteger)}catch{return []}}
function App(){
 const [url,setURL]=useState(location.pathname+location.search)
 const [mode,auth]=useState(null),[problem,setProblem]=useState('')
 const [data,setData]=useState(null),[saved,setSaved]=useState(initialBookmarks)
 const [filters,setFilters]=useState({query:'',level:'',availability:'',layout:'grid'})
 const seq=useRef(0)
 const parsed=new URL(url,location.origin),page=parsed.pathname,query=parsed.searchParams
 function go(to,scroll=true){
   if(to!==location.pathname+location.search)history.pushState(null,'',to)
   setURL(to);auth(null)
   if(scroll)window.scrollTo(0,0)
 }
 async function refresh(){
   const n=++seq.current
   try{
     const session=await request('/session')
     const [catalog,my,admin]=await Promise.all([request('/courses'),session.user?.role==='student'?request('/me/enrollments'):[],session.user?.role==='admin'?request('/admin/overview'):null])
     if(n===seq.current){setData({...session,...catalog,my,admin});setProblem('')}
   }catch(e){if(n===seq.current){setProblem(e.message);setData(null)}}
 }
 useEffect(()=>{
   refresh()
   const back=()=>{setURL(location.pathname+location.search);auth(null)}
   const refocus=()=>{if(document.visibilityState==='visible')refresh()}
   const timer=setInterval(refocus,60000)
   addEventListener('popstate',back);document.addEventListener('visibilitychange',refocus)
   return()=>{removeEventListener('popstate',back);document.removeEventListener('visibilitychange',refocus);clearInterval(timer)}
 },[])
 useEffect(()=>{document.title=(page.startsWith('/admin')?'Dashboard':page==='/learning'?'My learning':page==='/saved'?'Saved courses':page==='/about'?'About':'Courses')+' | Orbit Academy'},[page])
 function toggle(id){
    const next=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id]
    setSaved(next);try{localStorage.setItem('orbit-saved',JSON.stringify(next))}catch{}
 }
 if(!data)return problem?<Empty title="Could not load the academy" detail={problem}><button className="btn" onClick={refresh}>Try again</button></Empty>:<div className="loading" role="status">Loading Orbit Academy…</div>
 const detail=page.match(/^\/courses\/(\d+)$/)
 const content=page==='/'||page==='/saved'?<Catalog savedOnly={page==='/saved'}/>:detail?<Detail key={page} id={Number(detail[1])}/>:page==='/learning'?<Learning/>:page==='/about'?<About/>:page==='/admin'||page.startsWith('/admin/')?<Admin key={page}/>:<Empty title="Page not found"><Link className="btn" to="/">Browse courses</Link></Empty>
 return <Context.Provider value={{...data,auth,refresh,go,page,query,saved,toggle,filters,setFilters}}>
  <Header key={page}/><main>{content}</main>
  <footer><div className="wrap flex justify-between items-center gap-4 flex-wrap"><Logo/><span>In-person learning · Cairo, Egypt</span><Link to="/about">Contact &amp; policies</Link></div></footer>
  {mode&&<Auth key={mode} mode={mode}/>}
 </Context.Provider>
}
const root=document.getElementById('root')
if(ReactDOM.createRoot) ReactDOM.createRoot(root).render(<App/>)
else ReactDOM.render(<App/>,root)
