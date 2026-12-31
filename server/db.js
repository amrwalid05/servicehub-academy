import {readFileSync, mkdirSync} from 'node:fs'
import {dirname} from 'node:path'

const schema = readFileSync(new URL('./schema.sql',import.meta.url),'utf8')
const statements = schema.replace(/^--.*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean)
const adapter = (query) => ({
  all:query,
  async one(sql,args){ return (await query(sql,args))[0] },
  async run(sql,args){ return (await query(sql,args)).insertId }
})

// Every write goes through one short transaction. The guard also covers multi-table
// actions such as publishing a timetable or withdrawing an entire group.
export async function openDB({url, file='data/academy.sqlite'}={}){
  let transaction, close
  if(url){
    const mysql=(await import('mysql2/promise')).default
    const pool=mysql.createPool(url)
    const init=await pool.getConnection()
    try {
      for (const stmt of statements) await init.query(stmt+' ENGINE=InnoDB')
      for(const [name,table,columns] of [['ix_roster','enrollments','group_id,status'],['ix_expiry','auth_sessions','expires_at']]){
        const [rows]=await init.execute('SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name=? AND index_name=?',[table,name])
        if(!rows.length) await init.query('CREATE INDEX '+name+' ON '+table+' ('+columns+')')
      }
      await init.query('INSERT IGNORE INTO mutation_guard (id) VALUES (1)')
    }finally{init.release()}
    transaction=async (write,fn)=>{
      const con=await pool.getConnection()
      try {
        await con.query('SET TRANSACTION ISOLATION LEVEL '+(write?'READ COMMITTED':'REPEATABLE READ'))
        await con.beginTransaction()
        if(write) await con.query('SELECT id FROM mutation_guard WHERE id=1 FOR UPDATE')
        const result=await fn(adapter(async(sql,args=[]) => (await con.execute(sql,args))[0]))
        await con.commit()
        return result
      }catch(e){ await con.rollback();throw e }
      finally {con.release()}
    }
    close=()=>pool.end()
  } else {
    const {DatabaseSync}=await import('node:sqlite')
    if(file!==':memory:') mkdirSync(dirname(file),{recursive:true})
    const db=new DatabaseSync(file)
    db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;')
    for(const s of statements) db.exec(s.replaceAll('AUTO_INCREMENT','AUTOINCREMENT'))
    db.exec('INSERT OR IGNORE INTO mutation_guard VALUES(1); CREATE INDEX IF NOT EXISTS ix_roster ON enrollments(group_id,status); CREATE INDEX IF NOT EXISTS ix_expiry ON auth_sessions(expires_at)')
    const client=adapter(async(sql,args=[])=>{
      const stmt=db.prepare(sql)
      if(/^\s*SELECT/i.test(sql)) return stmt.all(...args)
      return {insertId: Number(stmt.run(...args).lastInsertRowid)}
    })
    // Keep async callbacks from interleaving on this single SQLite connection.
    let tail=Promise.resolve()
    transaction=(write,fn)=>{
      const result=tail.then(async()=>{
        db.exec(write?'BEGIN IMMEDIATE':'BEGIN')
        try {const value=await fn(client);db.exec('COMMIT');return value}
        catch(e){db.exec('ROLLBACK');throw e}
      })
      tail=result.catch(()=>{})
      return result
    }
    close=()=>db.close()
  }
  return {read:fn=>transaction(false,fn),write:fn=>transaction(true,fn),close}
}
