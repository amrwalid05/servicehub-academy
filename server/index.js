import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {openDB} from './db.js'
import {initialize} from './seed.js'
import {buildApp} from './app.js'
if(fs.existsSync('.env'))process.loadEnvFile('.env')
const {NODE_ENV,DATABASE_URL,DB_FILE,PORT=4173,HOST='127.0.0.1'}=process.env
const production=NODE_ENV==='production'
if(!/^\d+$/.test(PORT)||+PORT<1||+PORT>65535)throw Error('Choose a port between 1 and 65535.')
const demo=!production&&(process.env.DEMO??(DATABASE_URL?'0':'1'))==='1'
if(production&&!DATABASE_URL)throw Error('Configure a production MySQL database first.')
if(demo&&!['127.0.0.1','localhost','::1'].includes(HOST))throw Error('Demo accounts require a loopback host.')
const db=await openDB({url:DATABASE_URL,file:DB_FILE})
await initialize(db,{demo})
if(!demo&&await db.read(q=>q.one('SELECT id FROM schema_versions WHERE id=1')))throw Error('This database contains demo accounts. Use a separate database.')
const app=buildApp(db,{demo,production})
const server=app.listen(Number(PORT),HOST,()=>{
  const url='http://'+HOST+':'+PORT
  console.log('Orbit Academy: '+url+(demo?' (local demo)':''))
  if(!production&&HOST==='127.0.0.1'&&process.platform==='win32'&&process.argv.includes('--open')){
    const child=spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'})
    child.on('error',()=>console.log('Open the address printed above in your browser.'))
    child.unref()
  }
})
server.on('error',err=>{
  console.error(err.code==='EADDRINUSE'?'Port '+PORT+' is already in use. Try another PORT or stop the previous server.':err.message)
  process.exitCode=1
  db.close()
})
for(const event of ['SIGTERM','SIGINT'])process.on(event,()=>server.close(()=>db.close()))
