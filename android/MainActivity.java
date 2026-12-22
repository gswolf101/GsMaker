package com.gswolf101.webapp;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * App Android do editor (GsThumbMaker ou GsAnimMaker): o mesmo site, rodando num WebView em tela própria.
 * As páginas ficam em assets/www e são servidas num endereço https reservado pra isso
 * (appassets.androidplatform.net). Assim o WebView trata o app como site seguro:
 * localStorage, IndexedDB e WebCodecs (exportar vídeo) funcionam.
 * O JavaScript fala com o app pelo objeto window.GsAndroid (salvar arquivos, tela cheia).
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String HOME = "https://" + HOST + "/index.html";
    static final int PICK_FILES = 7;

    WebView web;
    FrameLayout root;
    ValueCallback<Uri[]> fileCallback;
    boolean immersive = false;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        root = new FrameLayout(this);
        root.setBackgroundColor(0xFF0E0E10);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        getWindow().setStatusBarColor(0xFF0E0E10);
        getWindow().setNavigationBarColor(0xFF0E0E10);
        // o conteúdo fica fora das barras do sistema (o Android 15+ desenha por baixo delas)
        root.setOnApplyWindowInsetsListener((View v, WindowInsets in) -> {
            if (immersive) v.setPadding(0, 0, 0, 0);
            else v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in.consumeSystemWindowInsets();
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        web.addJavascriptInterface(new Bridge(), "GsAndroid");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return asset(u.getPath());
                return null; // texturas, skins e fontes vêm da internet normalmente
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { /* sem navegador */ }
                return true; // links pra fora abrem no navegador
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                // o site pede ".jar", ".json"...: o Android só entende tipos MIME, então só filtra quando é imagem
                boolean images = true;
                for (String t : params.getAcceptTypes()) if (t == null || !t.startsWith("image/")) images = false;
                i.setType(images ? "image/*" : "*/*");
                if (params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try { startActivityForResult(Intent.createChooser(i, "Escolher arquivo"), PICK_FILES); }
                catch (Exception e) { fileCallback = null; cb.onReceiveValue(null); return false; }
                return true;
            }
        });

        if (saved != null) web.restoreState(saved);
        else web.loadUrl(HOME);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req != PICK_FILES || fileCallback == null) { super.onActivityResult(req, res, data); return; }
        Uri[] result = null;
        if (res == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                result = new Uri[n];
                for (int k = 0; k < n; k++) result[k] = data.getClipData().getItemAt(k).getUri();
            } else if (data.getData() != null) result = new Uri[] { data.getData() };
        }
        fileCallback.onReceiveValue(result);
        fileCallback = null;
    }

    @Override
    public void onBackPressed() {
        if (immersive) { setFull(false); web.evaluateJavascript("document.body.classList.remove('fullscreen')", null); return; }
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus && immersive) applyImmersive();
    }

    @SuppressWarnings("deprecation")
    void applyImmersive() {
        View d = getWindow().getDecorView();
        d.setSystemUiVisibility(immersive
            ? View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
              | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            : 0);
        root.requestApplyInsets();
    }

    void setFull(boolean on) { immersive = on; applyImmersive(); }

    // ---------- arquivos do app (assets/www) ----------
    static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html"); MIME.put("js", "text/javascript"); MIME.put("css", "text/css");
        MIME.put("png", "image/png"); MIME.put("jpg", "image/jpeg"); MIME.put("gif", "image/gif");
        MIME.put("svg", "image/svg+xml"); MIME.put("json", "application/json"); MIME.put("webp", "image/webp");
    }

    WebResourceResponse asset(String path) {
        if (path == null || path.isEmpty() || path.endsWith("/")) path = (path == null ? "/" : path) + "index.html";
        String rel = path.startsWith("/") ? path.substring(1) : path;
        if (rel.contains("..")) return notFound();
        String ext = rel.substring(rel.lastIndexOf('.') + 1).toLowerCase();
        String mime = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
        try {
            InputStream in = getAssets().open("www/" + rel);
            boolean text = mime.startsWith("text/") || mime.equals("application/json");
            return new WebResourceResponse(mime, text ? "utf-8" : null, in);
        } catch (Exception e) {
            return notFound();
        }
    }

    WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    }

    // ---------- ponte com o JavaScript ----------
    class Bridge {
        String name, mime;
        final List<byte[]> parts = new ArrayList<>();

        @JavascriptInterface
        public String version() {
            try { PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0); return p.versionName; }
            catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public void fullscreen(final boolean on) { runOnUiThread(() -> setFull(on)); }

        // salvar arquivo: begin(nome, tipo) + chunk(base64)... + end()
        @JavascriptInterface
        public void begin(String n, String m) { name = n; mime = m; parts.clear(); }

        @JavascriptInterface
        public void chunk(String b64) { parts.add(Base64.decode(b64, Base64.DEFAULT)); }

        /** Grava em Downloads/GsWolf e devolve onde ficou. */
        @JavascriptInterface
        public String end() {
            try {
                String where;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    cv.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/GsWolf");
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (uri == null) throw new Exception("sem acesso aos Downloads");
                    OutputStream out = getContentResolver().openOutputStream(uri);
                    for (byte[] p : parts) out.write(p);
                    out.close();
                    where = "Downloads/GsWolf/" + name;
                } else {
                    // Android 9 ou anterior: pasta do próprio app (não precisa de permissão)
                    File dir = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "GsWolf");
                    dir.mkdirs();
                    File f = new File(dir, name);
                    FileOutputStream out = new FileOutputStream(f);
                    for (byte[] p : parts) out.write(p);
                    out.close();
                    where = f.getAbsolutePath();
                }
                parts.clear();
                return where;
            } catch (Exception e) {
                parts.clear();
                return "erro: " + e.getMessage();
            }
        }
    }
}
