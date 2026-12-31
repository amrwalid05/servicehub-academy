import {randomBytes, createHash, timingSafeEqual, argon2} from 'node:crypto'
import {promisify} from 'node:util'
const hash=promisify(argon2)
export const DAY=86400000
export function check(test,message,status=400){
  if(!test) throw Object.assign(new Error(message),{status})
}
export function text(t,max=100,required=true){
  check(typeof t==='string'&&(!required||t.trim())&&t.trim().length<=max,'Check your text fields. Maximum length is '+max+' characters.')
  return t.trim()
}
export function integer(x,min=1,max=2147483647){
  check((typeof x==='number'||typeof x==='string')&&/^\d+$/.test(x)&&Number(x)>=min&&Number(x)<=max,'Enter a whole number between '+min+' and '+max+'.')
  return Number(x)
}
export function email(x) {
  const e=text(x,190).toLowerCase()
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e),'Enter a valid email address.')
  return e
}
export function phone(x=''){
  const v=text(x,32,false)
  check(!v||/^[+()\d .-]{6,32}$/.test(v),'Check the phone number.')
  return v
}
export async function passwordHash(password,salt=randomBytes(16)){
  check(typeof password==='string'&&password.length>=10&&password.length<=128,'Use a password with 10 to 128 characters.')
  const key=await hash('argon2id',{message:Buffer.from(password),nonce:salt,memory:19456,passes:2,parallelism:1,tagLength:32})
  return salt.toString('hex')+':'+key.toString('hex')
}
export async function verify(password,stored){
  if(typeof password!=='string'||password.length<10||password.length>128) return false
  const result=await passwordHash(password,Buffer.from(stored.split(':')[0],'hex'))
  return timingSafeEqual(Buffer.from(result),Buffer.from(stored))
}
export const digest=s=>createHash('sha256').update(s).digest('hex')
export const overlap=(a,b)=>a.start_utc<b.end_utc&&b.start_utc<a.end_utc
const cairo=new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export const local=t=>cairo.format(t).replace(' ','T')
// Input values represent wall time at the center regardless of browser location.
export function instant(value){
  check(typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value),'Enter both the date and time.')
  const base=Date.parse(value+'Z')
  check(Number.isFinite(base),'Invalid date.')
  const matches=[2,3].map(h=>base-h*3600000).filter(t=>local(t)===value)
  check(matches.length===1,'This time is skipped or repeated in Cairo. Choose another time.')
  return matches[0]
}
export const safeUser=u=>({id:u.id,name:u.name,email:u.email,phone:u.phone,role:u.role})
