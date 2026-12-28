const {app,BrowserWindow,ipcMain,globalShortcut,dialog,shell,clipboard}=require('electron');
const {spawn}=require('node:child_process');
const path=require('node:path');
const crypto=require('node:crypto');
let child,win,origin,closing=false;
const token=crypto.randomBytes(32).toString('hex');
const external=new Set(['https://ollama.com/download']);
async function stop(){if(origin)try{await fetch(origin+'/api/stop',{method:'POST',headers:{'Content-Type':'application/json','X-Stride-Token':token},body:'{}'});}catch{} if(win&&!win.isDestroyed())win.show();}
function trusted(event){return win && event.sender===win.webContents && event.senderFrame===win.webContents.mainFrame && event.senderFrame.url.startsWith(origin+'/');}
function createWindow(url){
  origin=url;
  win=new BrowserWindow({width:1380,height:930,minWidth:760,minHeight:650,backgroundColor:'#111b1a',title:'Stride Local',show:false,
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}});
  win.setMenuBarVisibility(false);
  win.webContents.session.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  win.webContents.setWindowOpenHandler(({url:target})=>{if(external.has(target))shell.openExternal(target);return {action:'deny'};});
  win.webContents.on('will-navigate',(event,target)=>{if(target!==origin+'/' && target!==origin+'/index.html')event.preventDefault();});
  win.webContents.on('will-attach-webview',event=>event.preventDefault());
  ipcMain.handle('stride:conceal',event=>{if(trusted(event)){win.hide();if(process.platform==='darwin')app.hide();return true;}return false;});
  ipcMain.handle('stride:reveal',event=>{if(trusted(event)){if(process.platform==='darwin')app.show();win.show();return true;}return false;});
  ipcMain.handle('stride:copy',(event,text)=>{if(trusted(event)&&typeof text==='string'&&text.length<=20000){clipboard.writeText(text);return true;}return false;});
  win.once('ready-to-show',()=>win.show());
  win.loadURL(url);
  const registered=globalShortcut.register('CommandOrControl+Shift+.',stop);
  if(!registered)dialog.showMessageBox(win,{type:'warning',message:'The emergency shortcut is unavailable.',detail:'Another app may be using Ctrl/Cmd + Shift + . . Use Stop or move your mouse to a screen corner.'});
  win.on('closed',()=>app.quit());
}
app.whenReady().then(()=>{
  const root=path.join(__dirname,'..');
  const python=process.env.STRIDE_PYTHON||path.join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
  const executable=app.isPackaged?path.join(process.resourcesPath,'stride-server',process.platform==='win32'?'stride-server.exe':'stride-server'):python;
  const args=app.isPackaged?['--no-browser']:['-m','stride','--no-browser'];
  ipcMain.handle('studio',async(event,op)=>{
    if(!trusted(event))throw Error('Invalid window')
    if(op==='pin'){win.setAlwaysOnTop(!win.isAlwaysOnTop());return win.isAlwaysOnTop()?'Window pinned':'Window unpinned'}
    return require('./tools.cjs')(win,executable,op)
  })
  globalShortcut.register('CommandOrControl+Shift+Space',()=>{if(win){app.show?.();win.show();win.focus()}})
  child=spawn(executable,args,{cwd:app.isPackaged?process.resourcesPath:root,env:{...process.env,STRIDE_SESSION_TOKEN:token},stdio:['ignore','pipe','pipe'],windowsHide:true});
  let buffer='';let ready=false;
  child.stdout.on('data',data=>{buffer+=data.toString();for(let index;(index=buffer.indexOf('\n'))>=0;){const line=buffer.slice(0,index);buffer=buffer.slice(index+1);try{const parsed=JSON.parse(line);if(!ready&&/^http:\/\/127\.0\.0\.1:\d+$/.test(parsed.url)){ready=true;createWindow(parsed.url);}}catch{}}});
  child.stderr.on('data',data=>console.error(data.toString()));
  child.on('error',()=>{dialog.showErrorBox('Could not start Stride','Run the setup script first to create the Python environment. See README.md.');app.quit();});
  child.on('exit',()=>{if(!closing){dialog.showErrorBox('Stride stopped','The local server exited. Restart Stride. If it repeats, launch from a terminal to see the error.');app.quit();}});
  setTimeout(()=>{if(!ready&&!closing){dialog.showErrorBox('Startup took too long','The local server did not start. Check the setup guide.');app.quit();}},20000).unref();
});
app.on('before-quit',()=>{closing=true;globalShortcut.unregisterAll();if(child)child.kill();});
app.on('window-all-closed',()=>app.quit());

