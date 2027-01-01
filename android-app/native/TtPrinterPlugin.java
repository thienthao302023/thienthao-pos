package vn.thienthao.pos;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import android.app.Dialog;
import android.graphics.Color;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONArray;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.ArrayList;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Bộ in của app Thiên Thảo.
 * Chỉ làm đúng 1 việc: gửi nguyên các byte mà trang web đưa xuống tới máy in (qua LAN hoặc Bluetooth),
 * không tự thêm bất kỳ lệnh nào. Trang web chịu trách nhiệm chọn đúng loại lệnh (TSPL cho máy tem, ESC/POS cho máy bill).
 */
@CapacitorPlugin(
    name = "TtPrinter",
    permissions = { @Permission(alias = "bt", strings = { Manifest.permission.BLUETOOTH_CONNECT }) }
)
public class TtPrinterPlugin extends Plugin {
    private static final UUID SPP = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    private boolean needBtPermission() {
        return Build.VERSION.SDK_INT >= 31 && getPermissionState("bt") != PermissionState.GRANTED;
    }

    /* ---------- Gửi lệnh in ---------- */
    @PluginMethod
    public void send(PluginCall call) {
        if (call.getString("data") == null) { call.reject("Thiếu dữ liệu in"); return; }
        if ("bt".equals(call.getString("conn")) && needBtPermission()) {
            requestPermissionForAlias("bt", call, "btPermSend");
            return;
        }
        doSend(call);
    }

    @PermissionCallback
    private void btPermSend(PluginCall call) {
        if (getPermissionState("bt") == PermissionState.GRANTED) doSend(call);
        else call.reject("Chưa cho phép app dùng Bluetooth");
    }

    private void doSend(final PluginCall call) {
        final byte[] bytes;
        try {
            bytes = Base64.decode(call.getString("data"), Base64.DEFAULT);
        } catch (Exception e) {
            call.reject("Dữ liệu in bị lỗi");
            return;
        }
        worker.execute(() -> {
            try {
                if ("bt".equals(call.getString("conn"))) {
                    sendBt(call.getString("address"), bytes);
                } else {
                    sendLan(call.getString("host"), call.getInt("port", 9100), call.getInt("timeout", 8000), bytes);
                }
                call.resolve();
            } catch (Exception e) {
                call.reject(friendly(e));
            }
        });
    }

    private void sendLan(String host, int port, int timeout, byte[] data) throws IOException {
        if (host == null || host.trim().isEmpty()) throw new IOException("Chưa có địa chỉ IP máy in");
        try (Socket s = new Socket()) {
            s.connect(new InetSocketAddress(host.trim(), port), timeout);
            s.setSoTimeout(timeout);
            OutputStream o = s.getOutputStream();
            for (int i = 0; i < data.length; i += 8192) {
                o.write(data, i, Math.min(8192, data.length - i));
            }
            o.flush();
            try { Thread.sleep(300); } catch (InterruptedException ignored) { }
        }
    }

    @SuppressLint("MissingPermission")
    private void sendBt(String address, byte[] data) throws IOException {
        BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
        if (ad == null) throw new IOException("Điện thoại không có Bluetooth");
        if (!ad.isEnabled()) throw new IOException("Bluetooth đang tắt");
        if (address == null || address.isEmpty()) throw new IOException("Chưa chọn máy in Bluetooth");
        BluetoothDevice dev = ad.getRemoteDevice(address);
        try { ad.cancelDiscovery(); } catch (Exception ignored) { }
        BluetoothSocket s = null;
        try {
            try {
                s = dev.createRfcommSocketToServiceRecord(SPP);
                s.connect();
            } catch (IOException first) {
                if (s != null) try { s.close(); } catch (IOException ignored) { }
                s = dev.createInsecureRfcommSocketToServiceRecord(SPP);
                s.connect();
            }
            OutputStream o = s.getOutputStream();
            for (int i = 0; i < data.length; i += 2048) {
                o.write(data, i, Math.min(2048, data.length - i));
                o.flush();
            }
            // chờ máy in nhận hết dữ liệu rồi mới ngắt kết nối
            try { Thread.sleep(Math.min(8000, 600 + data.length / 20)); } catch (InterruptedException ignored) { }
        } finally {
            if (s != null) try { s.close(); } catch (IOException ignored) { }
        }
    }

    private String friendly(Exception e) {
        String m = e.getMessage() == null ? e.toString() : e.getMessage();
        if (e instanceof java.net.SocketTimeoutException) return "Không kết nối được máy in (quá thời gian). Kiểm tra máy in đã bật và điện thoại cùng mạng wifi.";
        if (e instanceof java.net.ConnectException) return "Không kết nối được máy in. Kiểm tra IP, cổng và máy in đã bật.";
        if (e instanceof java.net.NoRouteToHostException) return "Không tìm thấy máy in trong mạng. Kiểm tra điện thoại cùng mạng wifi với máy in.";
        return m;
    }

    /* ---------- Danh sách máy Bluetooth đã ghép đôi ---------- */
    @PluginMethod
    public void btList(PluginCall call) {
        if (needBtPermission()) { requestPermissionForAlias("bt", call, "btPermList"); return; }
        doList(call);
    }

    @PermissionCallback
    private void btPermList(PluginCall call) {
        if (getPermissionState("bt") == PermissionState.GRANTED) doList(call);
        else call.reject("Chưa cho phép app dùng Bluetooth");
    }

    @SuppressLint("MissingPermission")
    private void doList(PluginCall call) {
        BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
        if (ad == null) { call.reject("Điện thoại không có Bluetooth"); return; }
        if (!ad.isEnabled()) { call.reject("Bluetooth đang tắt"); return; }
        JSArray arr = new JSArray();
        for (BluetoothDevice d : ad.getBondedDevices()) {
            JSObject o = new JSObject();
            o.put("name", d.getName() == null ? "" : d.getName());
            o.put("address", d.getAddress());
            arr.put(o);
        }
        JSObject r = new JSObject();
        r.put("devices", arr);
        call.resolve(r);
    }

    /* ---------- Cập nhật app: xem số phiên bản + tải APK mới rồi mở màn hình cài đặt của Android ----------
       Chỉ tải từ địa chỉ github.com của tiệm (Releases). Android luôn tự hỏi người dùng bấm Cài đặt; lần đầu còn hỏi cho phép
       "cài app từ nguồn này". Cùng khóa ký nên cài đè, giữ nguyên dữ liệu. */
    @PluginMethod
    public void appVersion(PluginCall call) {
        try {
            android.content.pm.PackageInfo pi = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            JSObject r = new JSObject();
            r.put("v", pi.versionName == null ? "" : pi.versionName);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }

    @PluginMethod
    public void installApk(final PluginCall call) {
        final String url = call.getString("url", "");
        if (!url.startsWith("https://github.com/thienthao302023/thienthao-pos/releases/")) { call.reject("Địa chỉ cập nhật không hợp lệ"); return; }
        if (Build.VERSION.SDK_INT >= 26 && !getContext().getPackageManager().canRequestPackageInstalls()) {
            try {
                Intent st = new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
                st.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(st);
            } catch (Exception e) { /* bỏ qua */ }
            JSObject r = new JSObject();
            r.put("perm", true);
            call.resolve(r);
            return;
        }
        worker.execute(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), "update");
                if (!dir.exists() && !dir.mkdirs()) throw new IOException("Không tạo được thư mục tạm");
                File out = new File(dir, "ThienThao-POS.apk");
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                c.setInstanceFollowRedirects(true);
                if (c.getResponseCode() != 200) throw new IOException("Máy chủ trả lỗi " + c.getResponseCode());
                try (java.io.InputStream in = c.getInputStream(); FileOutputStream fo = new FileOutputStream(out)) {
                    byte[] b = new byte[65536];
                    int n;
                    long tot = 0;
                    while ((n = in.read(b)) > 0) { fo.write(b, 0, n); tot += n; }
                    if (tot < 1000000) throw new IOException("File tải về quá nhỏ");
                }
                Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", out);
                Intent it = new Intent(Intent.ACTION_VIEW);
                it.setDataAndType(u, "application/vnd.android.package-archive");
                it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(it);
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
            }
        });
    }

    /* ---------- Chia sẻ / lưu file (Excel, PDF, ảnh bill) qua bảng chia sẻ của điện thoại ---------- */
    @PluginMethod
    public void share(PluginCall call) {
        try {
            JSArray files = call.getArray("files");
            if (files == null || files.length() == 0) { call.reject("Không có file"); return; }
            File dir = new File(getContext().getCacheDir(), "share");
            if (!dir.exists() && !dir.mkdirs()) throw new IOException("Không tạo được thư mục tạm");
            ArrayList<Uri> uris = new ArrayList<>();
            String mime = null;
            for (int i = 0; i < files.length(); i++) {
                JSONObject f = files.getJSONObject(i);
                String name = f.optString("name", "file").replaceAll("[\\\\/:*?\"<>|]", "_");
                File out = new File(dir, name);
                try (FileOutputStream fo = new FileOutputStream(out)) {
                    fo.write(Base64.decode(f.optString("data", ""), Base64.DEFAULT));
                }
                uris.add(FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", out));
                String m = f.optString("mime", "application/octet-stream");
                mime = mime == null || mime.equals(m) ? m : "*/*";
            }
            Intent it;
            if (uris.size() == 1) {
                it = new Intent(Intent.ACTION_SEND);
                it.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            } else {
                it = new Intent(Intent.ACTION_SEND_MULTIPLE);
                it.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            }
            it.setType(mime);
            it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(it, "Chia sẻ / lưu file"));
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }

    /* ---------- Tra giá hãng (wiki.dov.vn) ----------
       Mở từng trang sản phẩm trong cửa sổ nhỏ của app (như trình duyệt thường, giữ cookie), chờ trang tải xong rồi đọc
       giá lẻ + C01..C04 hiện trên trang. Trang hiện thử thách "người thật" thì cửa sổ vẫn mở để người dùng tự qua bước đó.
       Chỉ đọc, không gửi gì đi. Tối đa 20 mã mỗi lần. */
    private static final String WK_JS = "(function(){try{var t=document.body?document.body.innerText:'';"
        + "if(/Just a moment|Verify you are human/i.test(document.title+' '+t.slice(0,300)))return JSON.stringify({s:'ch'});"
        + "if(/^\\s*404/.test(document.title+' '+t.slice(0,80)))return JSON.stringify({s:'nf'});"
        + "var o={s:'ok'};var h=document.querySelector('h1');o.n=h?h.innerText.trim():'';"
        + "var f=function(re){var m=t.match(re);return m?parseInt(m[1].replace(/\\./g,''),10):0};"
        + "o.r=f(/(\\d{1,3}(?:\\.\\d{3})+)\\s*\u0111\\s*[\\u2014\\-\\u2013]\\s*gi\u00e1 l\u1ebb/i);"
        + "['C01','C02','C03','C04'].forEach(function(k){o[k]=f(new RegExp(k+'[\\\\s\\\\S]{0,40}?(\\\\d{1,3}(?:\\\\.\\\\d{3})+)\\\\s*\u0111'))});"
        + "if(!o.C01&&!o.C02&&!o.C03&&!o.C04)o.s='no';return JSON.stringify(o)}catch(e){return JSON.stringify({s:'er'})}})()";

    private Dialog wkDlg;
    private WebView wkWv;
    private TextView wkTv;
    private final Handler wkH = new Handler(Looper.getMainLooper());
    private PluginCall wkCall;
    private JSONArray wkCodes, wkOut;
    private int wkIdx, wkTry;
    private boolean wkStop;

    @PluginMethod
    public void wikiPrice(final PluginCall call) {
        final JSArray arr = call.getArray("codes");
        if (arr == null || arr.length() == 0) { call.reject("Chưa có mã hàng"); return; }
        if (wkCall != null) { call.reject("Đang tra giá, đợi xong rồi thử lại"); return; }
        wkCall = call; wkCodes = arr; wkOut = new JSONArray(); wkIdx = 0; wkTry = 0; wkStop = false;
        getActivity().runOnUiThread(this::wkOpen);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void wkOpen() {
        try {
            LinearLayout box = new LinearLayout(getActivity());
            box.setOrientation(LinearLayout.VERTICAL);
            box.setBackgroundColor(Color.WHITE);
            box.setOnApplyWindowInsetsListener((v, ins) -> {
                v.setPadding(0, ins.getSystemWindowInsetTop(), 0, ins.getSystemWindowInsetBottom());
                return ins;
            });
            LinearLayout bar = new LinearLayout(getActivity());
            bar.setOrientation(LinearLayout.HORIZONTAL);
            bar.setGravity(Gravity.CENTER_VERTICAL);
            bar.setBackgroundColor(0xFF22262B);
            bar.setPadding(24, 12, 24, 12);
            wkTv = new TextView(getActivity());
            wkTv.setTextColor(Color.WHITE);
            wkTv.setTextSize(15);
            bar.addView(wkTv, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            Button b = new Button(getActivity());
            b.setText("Hủy");
            b.setOnClickListener(v -> wkFinish("Đã hủy"));
            bar.addView(b);
            box.addView(bar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            wkWv = new WebView(getActivity());
            WebSettings st = wkWv.getSettings();
            st.setJavaScriptEnabled(true);
            st.setDomStorageEnabled(true);
            CookieManager.getInstance().setAcceptCookie(true);
            CookieManager.getInstance().setAcceptThirdPartyCookies(wkWv, true);
            wkWv.setWebViewClient(new WebViewClient());
            box.addView(wkWv, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
            wkDlg = new Dialog(getActivity(), android.R.style.Theme_DeviceDefault_NoActionBar);
            wkDlg.requestWindowFeature(Window.FEATURE_NO_TITLE);
            wkDlg.setContentView(box);
            wkDlg.setOnCancelListener(d -> wkFinish("Đã hủy"));
            wkHide(true);
            wkDlg.show();
            wkNext();
        } catch (Exception e) {
            wkFinish(e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }

    /* Chạy ngầm: cửa sổ tra giá trong suốt, không chặn chạm; chỉ hiện ra khi wiki đòi xác minh "người thật" */
    private void wkHide(boolean hide) {
        try {
            Window w = wkDlg.getWindow();
            if (w == null) return;
            int fl = android.view.WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE | android.view.WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | android.view.WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
            android.view.WindowManager.LayoutParams lp = w.getAttributes();
            /* Ẩn thật: cửa sổ nằm ngoài màn hình (một số máy Xiaomi không tôn trọng alpha nên hiện màn đen); mở lại đủ màn khi wiki đòi xác minh */
            if (hide) {
                w.setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.TRANSPARENT));
                w.addFlags(fl); w.setDimAmount(0f); w.getDecorView().setAlpha(0f);
                lp.gravity = Gravity.TOP | Gravity.LEFT; lp.x = -20000; lp.y = 0;
            } else {
                w.setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.WHITE));
                w.clearFlags(fl); w.getDecorView().setAlpha(1f);
                lp.gravity = Gravity.TOP | Gravity.LEFT; lp.x = 0; lp.y = 0;
            }
            w.setAttributes(lp);
        } catch (Exception ignored) { }
    }

    private void wkNext() {
        if (wkStop) return;
        wkHide(true);
        if (wkIdx >= wkCodes.length()) { wkFinish(null); return; }
        String code = wkCodes.optString(wkIdx, "").replaceAll("[^0-9A-Za-z]", "").toUpperCase();
        wkTry = 0;
        wkTv.setText("Đang tra giá hãng " + (wkIdx + 1) + "/" + wkCodes.length() + ": " + code);
        wkWv.loadUrl("https://wiki.dov.vn/san-pham/" + code);
        wkH.postDelayed(() -> wkPoll(code, wkIdx), 2500);
    }

    private void wkPoll(final String code, final int idx) {
        if (wkStop || idx != wkIdx) return;
        wkWv.evaluateJavascript(WK_JS, r -> {
            if (wkStop || idx != wkIdx) return;
            String j = r == null ? "" : r;
            try {
                if (j.startsWith("\"")) j = new org.json.JSONTokener(j).nextValue().toString();
                JSONObject o = new JSONObject(j);
                String sv = o.optString("s");
                wkTry++;
                if ("ch".equals(sv) && wkTry >= 6) wkHide(false);
                boolean last = wkTry >= ("ch".equals(sv) ? 80 : 12);
                if ("ok".equals(sv) || "nf".equals(sv) || ("no".equals(sv) && last) || ("er".equals(sv) && last) || ("ch".equals(sv) && last)) {
                    JSONObject x = new JSONObject();
                    x.put("code", code);
                    x.put("s", sv);
                    x.put("name", o.optString("n"));
                    x.put("retail", o.optInt("r"));
                    for (String k : new String[] { "C01", "C02", "C03", "C04" }) x.put(k, o.optInt(k));
                    wkOut.put(x);
                    wkIdx++;
                    wkNext();
                    return;
                }
            } catch (Exception ignored) { }
            wkH.postDelayed(() -> wkPoll(code, idx), 700);
        });
    }

    private void wkFinish(String err) {
        if (wkStop) return;
        wkStop = true;
        final PluginCall c = wkCall;
        wkCall = null;
        try { if (wkDlg != null) wkDlg.dismiss(); } catch (Exception ignored) { }
        try { if (wkWv != null) { wkWv.stopLoading(); wkWv.destroy(); } } catch (Exception ignored) { }
        wkDlg = null; wkWv = null;
        if (c == null) return;
        if (err != null) { c.reject(err); return; }
        JSObject res = new JSObject();
        res.put("items", wkOut);
        c.resolve(res);
    }
}
