const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('strideDesktop',Object.freeze({
  studio:op=>ipcRenderer.invoke('studio',op),
  conceal:()=>ipcRenderer.invoke('stride:conceal'),
  reveal:()=>ipcRenderer.invoke('stride:reveal'),
  copyText:text=>ipcRenderer.invoke('stride:copy',text)
}));

