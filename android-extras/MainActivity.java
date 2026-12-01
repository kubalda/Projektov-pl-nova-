package cz.sbprojekt.planner;

import android.content.Context;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

/** Přidává tlačítku "Tisk / Uložit PDF" funkci i na Androidu (volba "Uložit jako PDF" v systémovém tiskovém dialogu). */
public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView webView = getBridge().getWebView();
        webView.addJavascriptInterface(new PrintBridge(webView), "AndroidPrint");
    }

    static class PrintBridge {
        private final WebView webView;

        PrintBridge(WebView webView) {
            this.webView = webView;
        }

        @JavascriptInterface
        public void print(final String title) {
            webView.post(new Runnable() {
                @Override
                public void run() {
                    PrintManager pm = (PrintManager) webView.getContext().getSystemService(Context.PRINT_SERVICE);
                    if (pm == null) return;
                    String name = (title == null || title.isEmpty()) ? "SB projekt" : title;
                    PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(name);
                    pm.print(name, adapter, new PrintAttributes.Builder().build());
                }
            });
        }
    }
}
