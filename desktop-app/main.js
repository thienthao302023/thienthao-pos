/* App máy tính Windows cho POS Thiên Thảo.
   - Mở thẳng trang GitHub Pages (sửa trang web là app tự có bản mới, không cần cài lại).
   - Gửi lệnh in (byte thô) tới máy in qua mạng LAN, cổng 9100 – giống bộ in của app Android.
   - Chỉ gửi tới địa chỉ trong mạng nội bộ (192.168.x.x, 10.x.x.x, 172.16–31.x.x) và chỉ nhận lệnh từ trang của tiệm. */
const { app, BrowserWindow, ipcMain, shell, Menu, dialog } = require('electron');
const net = require('net');
const path = require('path');

const SITE = 'https://thienthao302023.github.io/thienthao-pos/';
const ORIGIN = 'https://thienthao302023.github.io';
/* Một số máy Windows 10 (card đồ hoạ / driver cũ) bị trắng màn hình, không bấm được: tắt tăng tốc đồ hoạ, vẽ bằng CPU (app bán hàng không cần GPU) */
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('disable-gpu-compositing');

const fs = require('fs');
const logf = () => path.join(app.getPath('userData'), 'nhat-ky-loi.txt');
function log(m) { try { fs.appendFileSync(logf(), new Date().toISOString() + ' ' + m + '\n'); } catch (e) {} }

const fromSite = (u) => typeof u === 'string' && u.startsWith(SITE);

function privateHost(h) {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return false;
  const [a, b] = h.split('.').map(Number);
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

function sendLan(host, port, timeout, data) {
  return new Promise((resolve, reject) => {
    const s = new net.Socket();
    let done = false;
    const fail = (e) => { if (done) return; done = true; s.destroy(); reject(e); };
    s.setTimeout(timeout, () => { const e = new Error('timeout'); e.code = 'ETIMEDOUT'; fail(e); });
    s.once('error', fail);
    s.connect(port, host, () => {
      s.write(data, () => {
        /* chờ một chút cho máy in nhận hết rồi mới đóng kết nối */
        setTimeout(() => { if (done) return; done = true; s.end(); resolve({ ok: true }); }, 300);
      });
    });
  });
}

function friendly(e) {
  const c = e && e.code;
  if (c === 'ETIMEDOUT') return 'Không kết nối được máy in (quá thời gian). Kiểm tra máy in đã bật và máy tính cùng mạng với máy in.';
  if (c === 'ECONNREFUSED') return 'Không kết nối được máy in. Kiểm tra IP, cổng và máy in đã bật.';
  if (c === 'EHOSTUNREACH' || c === 'ENETUNREACH') return 'Không tìm thấy máy in trong mạng. Kiểm tra máy tính cùng mạng với máy in.';
  return (e && e.message) || String(e);
}

ipcMain.handle('tt-send', async (ev, o) => {
  const url = ev.senderFrame && ev.senderFrame.url;
  if (!fromSite(url)) throw new Error('Lệnh in không đến từ trang của tiệm');
  o = o || {};
  if (o.conn && o.conn !== 'lan') throw new Error('App máy tính chỉ in qua mạng LAN');
  const host = String(o.host || '').trim();
  if (!host) throw new Error('Chưa có địa chỉ IP máy in');
  if (!privateHost(host)) throw new Error('IP máy in phải là địa chỉ trong mạng nội bộ (VD: 192.168.1.199)');
  const port = Number(o.port) || 9100;
  if (port < 1 || port > 65535) throw new Error('Cổng máy in không hợp lệ');
  const timeout = Math.min(30000, Math.max(1000, Number(o.timeout) || 8000));
  const data = Buffer.from(String(o.data || ''), 'base64');
  if (!data.length) throw new Error('Không có dữ liệu in');
  try { return await sendLan(host, port, timeout, data); }
  catch (e) { throw new Error(friendly(e)); }
});

let win = null;
function createWindow() {
  win = new BrowserWindow({
    width: 1200, height: 860, minWidth: 380, minHeight: 500,
    title: 'Thiên Thảo', backgroundColor: '#f3f2ee', autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.webContents.setUserAgent(win.webContents.getUserAgent() + ' TTPOSDesktop');
  /* Trang khác (link ngoài) thì mở bằng trình duyệt của máy, không mở trong app */
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN)) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  /* F5 / Ctrl+R: tải lại trang. Ctrl+Shift+I: công cụ kiểm tra lỗi */
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F5' || (i.control && i.key.toLowerCase() === 'r')) { if (fromSite(win.webContents.getURL())) win.webContents.reload(); else win.loadURL(SITE); e.preventDefault(); }
    else if (i.key === 'F12' || (i.control && i.shift && i.key.toLowerCase() === 'i')) { win.webContents.toggleDevTools(); e.preventDefault(); }
  });
  /* Trang treo hoặc bộ vẽ bị tắt: ghi nhật ký và cho chọn tải lại */
  win.webContents.on('render-process-gone', (e, d) => { log('render-process-gone ' + JSON.stringify(d)); setTimeout(() => { if (win && !win.isDestroyed()) win.loadURL(SITE); }, 1000); });
  win.on('unresponsive', () => {
    log('unresponsive');
    dialog.showMessageBox(win, { type: 'warning', buttons: ['Tải lại', 'Đợi thêm'], defaultId: 0, title: 'Thiên Thảo', message: 'App không phản hồi. Tải lại trang?' })
      .then(r => { if (r.response === 0 && win && !win.isDestroyed()) { win.webContents.forcefullyCrashRenderer(); win.loadURL(SITE); } });
  });
  win.webContents.on('console-message', (e, level, msg, line, src) => { if (level >= 3) log('console ' + msg + ' @' + src + ':' + line); });
  win.webContents.on('did-fail-load', (e, code, desc, url, main) => {
    if (!main) return;log('did-fail-load ' + code + ' ' + desc + ' ' + url);
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<body style="font-family:sans-serif;padding:30px"><h2>Không mở được app</h2><p>Kiểm tra kết nối mạng rồi bấm F5 để thử lại.</p><p style="color:#888">Lỗi: ' + String(desc).replace(/</g,'') + '</p></body>'));
  });
  /* Hiện màn chờ ngay, rồi mới mở trang của tiệm */
  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<body style="font-family:sans-serif;background:#f3f2ee;display:flex;align-items:center;justify-content:center;height:90vh;color:#555"><div style="text-align:center"><h2>Thiên Thảo</h2><p>Đang mở app…</p></div></body>'))
    .catch(() => {}).finally(() => win.loadURL(SITE).catch(e => log('loadURL ' + e.message)));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => { log('start ' + app.getVersion() + ' ' + process.getSystemVersion()); Menu.setApplicationMenu(null); createWindow(); });
  app.on('window-all-closed', () => app.quit());
}
