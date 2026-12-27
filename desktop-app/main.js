/* App máy tính Windows cho POS Thiên Thảo.
   - Mở thẳng trang GitHub Pages (sửa trang web là app tự có bản mới, không cần cài lại).
   - Gửi lệnh in (byte thô) tới máy in qua mạng LAN, cổng 9100 – giống bộ in của app Android.
   - Chỉ gửi tới địa chỉ trong mạng nội bộ (192.168.x.x, 10.x.x.x, 172.16–31.x.x) và chỉ nhận lệnh từ trang của tiệm. */
const { app, BrowserWindow, ipcMain, shell, Menu, dialog, Tray, nativeImage } = require('electron');
const net = require('net');
const path = require('path');

const SITE = 'https://thienthao302023.github.io/thienthao-pos/';
const ORIGIN = 'https://thienthao302023.github.io';
const fs = require('fs');
/* Thư mục cài + thư mục dữ liệu phải KHÔNG DẤU: tên "Thiên Thảo" làm phần hiển thị bị tắt ngay trên Windows 10 (exitCode 3).
   productName = ThienThaoPOS; tên hiển thị (tiêu đề, biểu tượng) vẫn là "Thiên Thảo". */
app.setName('ThienThaoPOS');
app.setPath('userData', path.join(app.getPath('appData'), 'ThienThaoPOS'));
const logf = () => path.join(app.getPath('userData'), 'nhat-ky-loi.txt');
function log(m) { try { fs.appendFileSync(logf(), new Date().toISOString() + ' ' + m + '\n'); } catch (e) {} }

/* Một số máy Windows 10 có phần mềm chạy nền (diệt virus, bộ gõ…) làm phần hiển thị trang bị tắt ngay (render-process-gone, exitCode 3).
   App chạy theo "mức an toàn" lưu trong file muc-an-toan.txt; mỗi lần phần hiển thị bị tắt sớm thì tăng 1 mức và tự mở lại app:
   mức 1 (mặc định): tắt tăng tốc đồ hoạ + tắt sandbox + tắt RendererCodeIntegrity
   mức 2: thêm chạy JavaScript không JIT (--jitless)
   mức 3: thêm tắt cách ly trang (site isolation) – mức cuối */
const lvlf = () => path.join(app.getPath('userData'), 'muc-an-toan.txt');
let LVL = 1;
try { LVL = Math.min(3, Math.max(1, parseInt(fs.readFileSync(lvlf(), 'utf8'), 10) || 1)); } catch (e) {}
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('disable-gpu-compositing');
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-features', 'RendererCodeIntegrity,CalculateNativeWinOcclusion');
if (LVL >= 2) app.commandLine.appendSwitch('js-flags', '--jitless');
if (LVL >= 3) { app.commandLine.appendSwitch('disable-site-isolation-trials'); app.commandLine.appendSwitch('disable-features', 'RendererCodeIntegrity,CalculateNativeWinOcclusion,IsolateOrigins,site-per-process'); }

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

/* (22/12/2026) Tra giá hãng trên wiki.dov.vn (giống plugin wikiPrice của app Android): mở từng trang sản phẩm trong cửa sổ ẩn của app
   (như trình duyệt thường, giữ cookie riêng 'persist:wiki'), đọc giá lẻ + C01..C04 hiện trên trang. Trang hiện thử thách "người thật" thì
   cửa sổ tự hiện ra để người dùng bấm qua. Chỉ đọc, không gửi gì đi. Chỉ nhận lệnh từ trang của tiệm, tối đa 60 mã mỗi lần. */
const WK_JS = `(function(){try{var t=document.body?document.body.innerText:'';
if(/Just a moment|Verify you are human/i.test(document.title+' '+t.slice(0,300)))return JSON.stringify({s:'ch'});
if(/^\\s*404/.test(document.title+' '+t.slice(0,80)))return JSON.stringify({s:'nf'});
var o={s:'ok'};var h=document.querySelector('h1');o.n=h?h.innerText.trim():'';
var f=function(re){var m=t.match(re);return m?parseInt(m[1].replace(/\\./g,''),10):0};
o.r=f(/(\\d{1,3}(?:\\.\\d{3})+)\\s*\\u0111\\s*[\\u2014\\-\\u2013]\\s*gi\\u00e1 l\\u1ebb/i);
['C01','C02','C03','C04'].forEach(function(k){o[k]=f(new RegExp(k+'[\\\\s\\\\S]{0,40}?(\\\\d{1,3}(?:\\\\.\\\\d{3})+)\\\\s*\\u0111'))});
if(!o.C01&&!o.C02&&!o.C03&&!o.C04)o.s='no';return JSON.stringify(o)}catch(e){return JSON.stringify({s:'er'})}})()`;
/* Cập nhật app: tải file cài mới từ Releases của tiệm rồi chạy cài ngầm (/S, cài theo người dùng nên không hỏi quyền quản trị),
   cài xong app tự mở lại. Chỉ nhận lệnh từ trang của tiệm, chỉ tải từ github.com/thienthao302023/thienthao-pos. */
const UPD_URL = 'https://github.com/thienthao302023/thienthao-pos/releases/download/pc-app/ThienThao-POS-Setup.exe';
function dl(url, dest, hops, prog) {
  return new Promise((resolve, reject) => {
    if (hops > 5) return reject(new Error('Chuyển hướng quá nhiều'));
    const u = new URL(url);
    if (u.protocol !== 'https:') return reject(new Error('Địa chỉ không an toàn'));
    require('https').get(u, { headers: { 'User-Agent': 'ThienThaoPOS' } }, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.resume(); return resolve(dl(new URL(r.headers.location, url).href, dest, hops + 1, prog)); }
      if (r.statusCode !== 200) { r.resume(); return reject(new Error('Máy chủ trả lỗi ' + r.statusCode)); }
      const tot = +r.headers['content-length'] || 0; let got = 0;
      const f = fs.createWriteStream(dest);
      r.on('data', (c) => { got += c.length; if (tot) prog(Math.round(got * 100 / tot)); });
      r.pipe(f);
      f.on('finish', () => f.close(() => resolve(got)));
      f.on('error', reject); r.on('error', reject);
    }).on('error', reject);
  });
}
let updBusy = false;
ipcMain.handle('tt-update', async (ev) => {
  if (!fromSite(ev.senderFrame && ev.senderFrame.url)) throw new Error('Lệnh không đến từ trang của tiệm');
  if (updBusy) throw new Error('Đang tải bản mới, đợi xong');
  updBusy = true;
  try {
    const f = path.join(app.getPath('temp'), 'ThienThao-POS-Setup.exe');
    try { fs.unlinkSync(f); } catch (e) {}
    const n = await dl(UPD_URL, f, 0, (p) => { try { ev.sender.send('tt-upd-prog', p); } catch (e) {} });
    if (n < 5e6) throw new Error('File tải về quá nhỏ (' + n + ' byte)');
    log('update: tải xong ' + n + ' byte, chạy cài ngầm');
    require('child_process').spawn(f, ['/S', '--force-run', '--updated'], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => app.quit(), 800);
    return { ok: true };
  } finally { updBusy = false; }
});

let wk = null, wkStop = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
ipcMain.handle('tt-wiki-cancel', (ev) => { if (!fromSite(ev.senderFrame && ev.senderFrame.url)) return; wkStop = true; });
ipcMain.handle('tt-wiki', async (ev, o) => {
  if (!fromSite(ev.senderFrame && ev.senderFrame.url)) throw new Error('Lệnh không đến từ trang của tiệm');
  if (wk) throw new Error('Đang tra giá, đợi xong rồi thử lại');
  const codes = ((o && o.codes) || []).slice(0, 60).map((c) => String(c || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase());
  if (!codes.length) throw new Error('Chưa có mã hàng');
  wkStop = false;
  const sender = ev.sender, out = [];
  wk = new BrowserWindow({ width: 900, height: 700, show: false, title: 'Tra giá hãng', autoHideMenuBar: true,
    webPreferences: { partition: 'persist:wiki', contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
  wk.on('close', () => { wkStop = true; });
  try {
    for (let i = 0; i < codes.length && !wkStop; i++) {
      const code = codes[i];
      try { sender.send('tt-wiki-prog', { i: i + 1, n: codes.length, code }); } catch (e) {}
      let x = { s: 'er' };
      try { await wk.loadURL('https://wiki.dov.vn/san-pham/' + code); } catch (e) { /* 404 hoặc lỗi tải: vẫn đọc trang */ }
      for (let t = 0; t < 120 && !wkStop; t++) {
        await sleep(t === 0 ? 1500 : 700);
        let j = '';
        try { j = await wk.webContents.executeJavaScript(WK_JS); } catch (e) { j = ''; }
        try { x = JSON.parse(j); } catch (e) { x = { s: 'er' }; }
        if (x.s === 'ch') { if (t >= 6 && !wk.isVisible()) wk.show(); }
        else { if (wk.isVisible()) wk.hide(); if (x.s === 'ok' || x.s === 'nf' || t >= 12) break; }
      }
      out.push({ code, s: x.s, name: x.n || '', retail: x.r || 0, C01: x.C01 || 0, C02: x.C02 || 0, C03: x.C03 || 0, C04: x.C04 || 0 });
    }
  } finally { try { if (wk && !wk.isDestroyed()) wk.destroy(); } catch (e) {} wk = null; }
  if (wkStop && out.length < codes.length) throw new Error('Đã hủy');
  return { items: out };
});

let win = null, tray = null, quitting = false, askClose = false;
const HIDDEN = process.argv.includes('--hidden');
function showWin() { if (!win || win.isDestroyed()) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
function autoOn() { try { return app.getLoginItemSettings().openAtLogin; } catch (e) { return false; } }
function setAuto(on) { try { app.setLoginItemSettings({ openAtLogin: !!on, args: ['--hidden'] }); } catch (e) { log('autostart ' + e.message); } }
/* Khay hệ thống (cạnh đồng hồ): bấm X chỉ ẩn cửa sổ, app vẫn chạy để nhận lệnh in từ điện thoại. Thoát hẳn bằng menu chuột phải ở biểu tượng khay. */
function makeTray() {
  try {
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'build', 'icon.png')).resize({ width: 16, height: 16 }));
    tray.setToolTip('Thiên Thảo POS');
    const menu = () => Menu.buildFromTemplate([
      { label: 'Mở Thiên Thảo', click: showWin },
      { label: 'Tự mở khi bật máy', type: 'checkbox', checked: autoOn(), click: (i) => setAuto(i.checked) },
      { type: 'separator' },
      { label: 'Thoát hẳn', click: () => { quitting = true; app.quit(); } }
    ]);
    tray.on('click', showWin);
    tray.on('right-click', () => tray.popUpContextMenu(menu()));
  } catch (e) { log('tray ' + e.message); }
}
function createWindow() {
  win = new BrowserWindow({
    width: 1200, height: 860, minWidth: 380, minHeight: 500,
    title: 'Thiên Thảo', backgroundColor: '#f3f2ee', autoHideMenuBar: true, show: !HIDDEN,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false }
  });
  win.on('session-end', () => { quitting = true; });
  /* Bấm X: hỏi Thu nhỏ xuống khay (app vẫn chạy nền để nhận lệnh in) hay Thoát hẳn; tick "Nhớ lựa chọn" thì lần sau không hỏi (file khi-tat.txt) */
  win.on('close', (e) => {
    if (quitting || !tray) return;
    e.preventDefault();
    const kf = path.join(app.getPath('userData'), 'khi-tat.txt');
    let mem = ''; try { mem = fs.readFileSync(kf, 'utf8').trim(); } catch (x) {}
    if (mem === 'tray') { win.hide(); return; }
    if (mem === 'quit') { quitting = true; app.quit(); return; }
    if (askClose) return; askClose = true;
    dialog.showMessageBox(win, { type: 'question', buttons: ['Thu nhỏ xuống khay', 'Thoát hẳn', 'Hủy'], defaultId: 0, cancelId: 2, title: 'Thiên Thảo', message: 'Tắt app?', detail: 'Thu nhỏ xuống khay: app vẫn chạy nền để nhận lệnh in từ điện thoại.\nThoát hẳn: tắt app, không nhận lệnh in nữa.', checkboxLabel: 'Nhớ lựa chọn, lần sau không hỏi', checkboxChecked: false })
      .then((r) => {
        askClose = false;
        if (r.response === 2) return;
        if (r.checkboxChecked) { try { fs.writeFileSync(kf, r.response === 0 ? 'tray' : 'quit'); } catch (x) {} }
        if (r.response === 0) { if (win && !win.isDestroyed()) win.hide(); } else { quitting = true; app.quit(); }
      });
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
  /* Phần hiển thị bị tắt: tắt sớm (chưa mở được trang) thì tăng mức an toàn và mở lại app; tắt về sau thì tải lại trang (tối đa 3 lần liền) */
  let crashes = 0, okLoad = false;
  win.webContents.on('did-finish-load', () => { if (fromSite(win.webContents.getURL())) { okLoad = true; crashes = 0; } });
  win.webContents.on('render-process-gone', (e, d) => {
    log('render-process-gone ' + JSON.stringify(d) + ' muc=' + LVL);
    if (d && d.reason === 'clean-exit') return;
    crashes++;
    if (!okLoad && LVL < 3) { try { fs.writeFileSync(lvlf(), String(LVL + 1)); } catch (x) {} log('tang muc an toan -> ' + (LVL + 1)); app.relaunch(); app.exit(0); return; }
    if (crashes <= 3) { setTimeout(() => { if (win && !win.isDestroyed()) win.loadURL(SITE); }, 1500); return; }
    dialog.showMessageBox(win, { type: 'error', buttons: ['Đóng app'], title: 'Thiên Thảo', message: 'App không hiển thị được trang trên máy này.', detail: 'Hãy gửi file nhật ký lỗi cho người hỗ trợ:\n' + logf() }).then(() => app.quit());
  });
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
  app.on('second-instance', () => showWin());
  app.on('before-quit', () => { quitting = true; });
  app.whenReady().then(() => { log('start ' + app.getVersion() + ' ' + process.getSystemVersion() + ' muc=' + LVL + ' exe=' + app.getPath('exe')); Menu.setApplicationMenu(null); createWindow(); makeTray();
    try { const f = path.join(app.getPath('userData'), 'tu-khoi-dong.txt'); if (!fs.existsSync(f)) { setAuto(true); fs.writeFileSync(f, '1'); } } catch (e) {} });
  app.on('window-all-closed', () => { if (!tray) app.quit(); });
}
