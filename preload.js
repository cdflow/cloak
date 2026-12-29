const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('api',(c,a)=>ipcRenderer.invoke('api',c,a));
