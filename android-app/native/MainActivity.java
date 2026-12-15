package vn.thienthao.pos;

import android.os.Bundle;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TtPrinterPlugin.class);
        super.onCreate(savedInstanceState);

        // Nút / cử chỉ Quay lại: hỏi trang web (window.ttBack). Trang trả về false thì mới thoát app.
        // Trang chưa có ttBack (đang tải, mất mạng) thì lùi trang nếu được, không thì thoát.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                final WebView w = getBridge() != null ? getBridge().getWebView() : null;
                if (w == null) { finish(); return; }
                w.evaluateJavascript("(function(){try{return typeof window.ttBack==='function'?(window.ttBack()?'1':'0'):'n'}catch(e){return '1'}})()", r -> {
                    String v = r == null ? "" : r.replace("\"", "");
                    if ("0".equals(v)) finish();
                    else if ("n".equals(v)) { if (w.canGoBack()) w.goBack(); else finish(); }
                });
            }
        });
    }
}
