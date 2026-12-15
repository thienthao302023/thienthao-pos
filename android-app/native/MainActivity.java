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

        // Nút / cử chỉ Quay lại: chuyển cho trang web xử lý (đóng bảng → về tab Hàng → báo "bấm lần nữa để thoát").
        // Trang web hết đường lùi thì mới thoát app.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView w = getBridge() != null ? getBridge().getWebView() : null;
                if (w != null && w.canGoBack()) {
                    w.goBack();
                } else {
                    finish();
                }
            }
        });
    }
}
