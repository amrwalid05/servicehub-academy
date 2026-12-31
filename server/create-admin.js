import fs from 'node:fs'
import {openDB} from './db.js'
import {email,text,passwordHash} from './rules.js'
if(fs.existsSync('.env'))process.loadEnvFile('.env')
const {DATABASE_URL,DB_FILE,ADMIN_NAME,ADMIN_EMAIL,ADMIN_PASSWORD}=process.env
if(!ADMIN_EMAIL||!ADMIN_PASSWORD||ADMIN_PASSWORD.length<14)throw Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 14 characters).')
const hash=await passwordHash(ADMIN_PASSWORD)
const db=await openDB({url:DATABASE_URL,file:DB_FILE})
try {
 await db.write(q=>q.run("INSERT INTO users (name,email,password_hash,role,created_at) VALUES (?,?,?,'admin',?)",[text(ADMIN_NAME||'Administrator'),email(ADMIN_EMAIL),hash,Date.now()]))
 console.log('Admin created. Remove the bootstrap credentials from your environment.')
}finally{await db.close()}
