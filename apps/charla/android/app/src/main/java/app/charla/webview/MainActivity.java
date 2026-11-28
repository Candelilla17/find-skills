package app.charla.webview;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Muestra Charla a pantalla completa. Toda la lógica vive en la web; esto solo es el contenedor. */
public class MainActivity extends Activity {

    private static final String NOT_CONFIGURED_PAGE =
        "<html><body style='font-family:sans-serif;padding:24px;color:#44403c'>"
            + "<h2>💬 Charla</h2>"
            + "<p>Esta APK todavía no sabe dónde está Charla.</p>"
            + "<p>Vuelve a compilarla indicando la dirección pública de la app:<br>"
            + "<code>./gradlew assembleDebug -PappUrl=https://tu-app.example/</code></p>"
            + "</body></html>";

    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        // Charla guarda el apodo y las salas recientes en localStorage.
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String appHost = Uri.parse(BuildConfig.APP_URL).getHost();
                if (appHost != null && appHost.equals(uri.getHost())) {
                    return false; // Navegación dentro de Charla.
                }
                startActivity(new Intent(Intent.ACTION_VIEW, uri)); // Enlaces externos, en el navegador.
                return true;
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else if (BuildConfig.APP_URL.isEmpty()) {
            webView.loadData(NOT_CONFIGURED_PAGE, "text/html; charset=utf-8", "UTF-8");
        } else {
            webView.loadUrl(BuildConfig.APP_URL);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
