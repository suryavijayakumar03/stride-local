const {dialog,app}=require('electron')
const fs=require('node:fs/promises'),path=require('node:path')
const {spawn}=require('node:child_process')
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
async function move(a,b,stamp,size){
 const info=await fs.lstat(a,{bigint:true})
 if(!info.isFile()||Number(info.mtimeNs)!==stamp||Number(info.size)!==size)throw Error('File changed')
 for(const file of [a,b]){
 const parent=path.dirname(file)
 if((await fs.lstat(parent)).isSymbolicLink())throw Error('Linked folder')
 }
 await fs.link(a,b)
 await fs.unlink(a)
}
module.exports=async function(win,exe,op){
 if(running)throw Error('Another tool is running')
 running=true
 try{
 if(op==='hardware')return await worker(exe,{op})
 if(op==='undo'){
 let failed=[]
 for(const [a,b,t,n] of undo){
 try{await move(b,a,t,n)}catch{failed.push([a,b,t,n])}
 }
 const count=undo.length-failed.length
 undo=failed
 return 'Restored '+count+' files. Skipped '+failed.length+'.'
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
 for(const item of result.moves){
 try{await fs.mkdir(path.dirname(item[1]),{recursive:true});await move(...item);undo.push(item)}catch{}
 }
 return 'Moved '+undo.length+' of '+result.moves.length+'. Undo available until the next sort or quit.\nDuplicates kept\n'+duplicates
 }finally{running=false}
}
