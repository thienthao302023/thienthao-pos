/* Cầu nối an toàn: trang web chỉ được gọi gửi lệnh in qua mạng LAN và tra giá hãng trên wiki.dov.vn */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ttDesktop', {
  send: (o) => ipcRenderer.invoke('tt-send', o),
  wiki: (o) => ipcRenderer.invoke('tt-wiki', o),
  wikiCancel: () => ipcRenderer.invoke('tt-wiki-cancel'),
  onWiki: (cb) => ipcRenderer.on('tt-wiki-prog', (e, d) => cb(d))
});
