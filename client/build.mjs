import {readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const ts=require(process.env.TYPESCRIPT_PATH||'typescript')
for(const name of ['ui','catalog','admin','app']){
 const {outputText,diagnostics}=ts.transpileModule(readFileSync(name+'.jsx','utf8'),{
  fileName:name+'.jsx',reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022,jsx:ts.JsxEmit.React,removeComments:false}
 })
 if(diagnostics.length)throw Error(name+': '+diagnostics.map(d=>d.messageText).join('; '))
 writeFileSync('../public/'+name+'.js',outputText)
}
if(!process.env.TYPESCRIPT_PATH){
 for(const name of ['react','react-dom']){
   copyFileSync('node_modules/'+name+'/umd/'+name+'.production.min.js','../public/'+name+'.js')
   copyFileSync('node_modules/'+name+'/LICENSE','../public/'+name+'-LICENSE.txt')
 }
}
