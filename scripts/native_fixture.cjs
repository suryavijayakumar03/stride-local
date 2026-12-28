// Isolated native input test surface. Never loads external content.
const {app,BrowserWindow,screen}=require('electron');
const path=require('node:path');
app.whenReady().then(()=>{
  const bounds=screen.getPrimaryDisplay().workArea;
  const win=new BrowserWindow({...bounds,frame:false,backgroundColor:'#111b1a',webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}});
  win.loadFile(path.join(__dirname,'../ui/practice.html'));
  win.webContents.on('did-finish-load',()=>{win.show();win.focus();});
});
app.on('window-all-closed',()=>app.quit());

