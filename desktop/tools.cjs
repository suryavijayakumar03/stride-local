const {dialog,app}=require('electron')
const fs=require('node:fs/promises'),path=require('node:path')
const {spawn}=require('node:child_process')
const move=require('./move.cjs')
function worker(exe,input){
 return new Promise((resolve,reject)=>{
 const child=spawn(exe,app.isPackaged?['--studio']:['-m','stride.studio'],{cwd:app.isPackaged?process.resourcesPath:path.join(__dirname,'..'),windowsHide:true,timeout:120000,env:{...process.env,PYTHONUTF8:'1'}})
 let out=''
 child.stdout.on('data',b=>out+=b)
 child.stderr.resume()
 child.on('error',reject)
 child.stdin.on('error',reject)
 child.on('close',()=>{
 try{const v=JSON.parse(out);if(v.error)reject(Error(v.error));else resolve(v.result)}
 catch{reject(Error('Tool failed. Check dependencies, permissions and file size.'))}
 })
 child.stdin.end(JSON.stringify(input))
 })
}
let running=false,undo=[],model=''
const SORT_DISABLED=true
const SORT_DISABLED_MSG='File sorting and undo are temporarily unavailable while a data-safety issue is being resolved. No changes were made. Note: undo history is held in memory and will be lost when the app exits. Other tools remain available.'
module.exports=async function(win,exe,op){
 if(running)throw Error('Another tool is running')
 running=true
 try{
 if(op==='hardware')return await worker(exe,{op})
 if(SORT_DISABLED&&(op==='scan'||op==='undo'))return SORT_DISABLED_MSG
 if(op==='undo'){
 let skipped=[],quarantine=[]
 let restored=0,i=0
 for(;i<undo.length;i++){
 const [a,b,t,n]=undo[i]
 try{await move(b,a,t,n);restored++}catch(e){
  if(e.code==='MOVE_PARTIAL'){quarantine.push({source:e.source,destination:e.destination,reason:e.message});i++;break}
  else skipped.push([a,b,t,n])
 }}
 const unprocessed=undo.slice(i)
 undo=[...skipped,...unprocessed]
 let msg='Restored '+restored+' files. Skipped '+skipped.length+'.'
 if(unprocessed.length)msg+=' Unprocessed: '+unprocessed.length+'.'
 if(quarantine.length){
 msg+='\n\nPaths requiring manual inspection ('+quarantine.length+'):'
 for(const q of quarantine)msg+='\n  '+q.source+' ↔ '+q.destination+': '+q.reason
 }
 return msg
 }
 if(!['voice','read','clean','scan'].includes(op))throw Error('Unknown tool')
 let file=model
 if(op!=='voice'||!file){
 const folder=['voice','scan'].includes(op)
 const picked=await dialog.showOpenDialog(win,{title:op==='voice'?'Choose an extracted Vosk language model folder':'Choose a local '+(folder?'folder':'file'),properties:[folder?'openDirectory':'openFile'],filters:folder?[]:[{name:'Documents',extensions:op==='clean'?['csv','xlsx']:['pdf','docx','txt','md','csv','xlsx','eml']}]})
 if(picked.canceled)return ''
 file=picked.filePaths[0]
 }
 const data={op,path:file}
 if(op==='voice'){
 if((await dialog.showMessageBox(win,{message:'Record six seconds from your microphone?',buttons:['Cancel','Record'],cancelId:0})).response!==1)return ''
 model=file
 }
 if(op==='clean'){
 const saved=await dialog.showSaveDialog(win,{defaultPath:'Clean report.xlsx',filters:[{name:'Excel',extensions:['xlsx']}]})
 if(saved.canceled)return ''
 data.output=saved.filePath
 }
 const result=await worker(exe,data)
 if(op!=='scan')return result
 const preview=result.moves.map(([a,b])=>path.basename(a)+' → '+path.basename(path.dirname(b))).join('\n')
 const duplicates=result.duplicates.map(pair=>pair.join(' = ')).join('\n')
 if(!preview)return 'No files found.'
 const answer=await dialog.showMessageBox(win,{message:'Group '+result.moves.length+' files by extension?',detail:'This replaces the last undo list. Duplicates are kept.\n'+preview+'\nDuplicate matches up to 64 MB\n'+duplicates,buttons:['Cancel','Move files'],cancelId:0})
 if(answer.response!==1)return 'Cancelled. Duplicate matches\n'+duplicates
 undo=[]
 let interrupted=null
 for(const item of result.moves){
 try{await fs.mkdir(path.dirname(item[1]),{recursive:true});await move(...item);undo.push(item)}catch(e){
  if(e.code==='MOVE_PARTIAL'){interrupted={source:e.source,destination:e.destination,reason:e.message};break}
 }}
 let msg='Moved '+undo.length+' of '+result.moves.length+'.'
 if(undo.length)msg+=' Undo available until the next sort or quit.'
 if(interrupted)msg+='\n\nStopped — paths require manual inspection:\n  '+interrupted.source+' ↔ '+interrupted.destination+'\n  '+interrupted.reason
 msg+='\nDuplicates kept\n'+duplicates
 return msg
 }finally{running=false}
}
