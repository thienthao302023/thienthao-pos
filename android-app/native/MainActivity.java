package vn.thienthao.pos;

import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TtPrinterPlugin.class);
        super.onCreate(savedInstanceState);

        // Không cho trang web tràn dưới thanh trạng thái / camera / thanh điều hướng (Android 15 bắt buộc tràn viền):
        // đẩy WebView vào trong phần an toàn, bàn phím mở thì WebView co lại phía trên bàn phím.
        try {
            getWindow().getDecorView().setBackgroundColor(0xFF22262B);
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).setAppearanceLightStatusBars(false);
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).setAppearanceLightNavigationBars(false);
            final View wv0 = getBridge() != null ? getBridge().getWebView() : null;
            if (wv0 != null) {
                ViewCompat.setOnApplyWindowInsetsListener(wv0, (v, ins) -> {
                    Insets b = ins.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                    Insets k = ins.getInsets(WindowInsetsCompat.Type.ime());
                    ViewGroup.LayoutParams lp0 = v.getLayoutParams();
                    if (lp0 instanceof ViewGroup.MarginLayoutParams) {
                        ViewGroup.MarginLayoutParams lp = (ViewGroup.MarginLayoutParams) lp0;
                        lp.topMargin = b.top; lp.leftMargin = b.left; lp.rightMargin = b.right;
                        lp.bottomMargin = Math.max(b.bottom, k.bottom);
                        v.setLayoutParams(lp);
                    }
                    return WindowInsetsCompat.CONSUMED;
                });
                ViewCompat.requestApplyInsets(wv0);
            }
        } catch (Throwable ignored) { }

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
