/* Cầu nối an toàn: trang web chỉ được gọi đúng 1 việc là gửi lệnh in qua mạng LAN */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ttDesktop', {
  send: (o) => ipcRenderer.invoke('tt-send', o)
});
