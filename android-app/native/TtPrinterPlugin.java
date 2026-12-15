package vn.thienthao.pos;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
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
}
