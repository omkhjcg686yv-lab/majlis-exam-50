package eg.majlis.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.LinearLayout;
import android.graphics.Typeface;
import android.view.Gravity;

public class MainActivity extends Activity {
    private WebView web;
    private View splash;
    private TextView splashTitle;
    private TextView splashSub;
    private static final String HOME = "https://omkhjcg686yv-lab.github.io/majlis-exam-50/majlis/";
    // باراميترات بتكسر أي كاش: نسخة التطبيق + native=1 (بيوقف الـservice worker جوه التطبيق)
    private String homeUrl() {
        String base = HOME + "?v=" + BuildConfigCode() + "&native=1";
        return base;
    }

    private String BuildConfigCode() {
        try {
            return String.valueOf(getPackageManager().getPackageInfo(getPackageName(), 0).versionCode);
        } catch (Throwable t) { return "0"; }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0b0d0a"));

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0b0d0a"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        // الإذاعات بتحوّل أحيانًا لـhttp — بنسمح بالوسائط دي عشان الصوت يشتغل
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);   // جوه التطبيق: مفيش كاش خالص
        // AppCache اتشال من الـSDK الجديد، فبننده بالانعكاس (شغال على الأجهزة القديمة بس)
        try { WebSettings.class.getMethod("setAppCacheEnabled", boolean.class).invoke(s, false); } catch (Throwable t) { }

        try { web.clearCache(true); } catch (Throwable t) { }
        try {
            if (Build.VERSION.SDK_INT >= 24) {
                android.webkit.ServiceWorkerController.getInstance();
            }
        } catch (Throwable t) { }
        web.setWebViewClient(new WebViewClient() {
            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, android.webkit.WebResourceRequest req) {
                try {
                    String u = req.getUrl() != null ? req.getUrl().toString() : "";
                    // بنمنع تسجيل الـservice worker جوه التطبيق: بيرجّع ملف فاضي
                    if (u.endsWith("/sw.js")) {
                        return new android.webkit.WebResourceResponse("text/javascript", "UTF-8",
                                new java.io.ByteArrayInputStream("/* disabled in app */".getBytes("UTF-8")));
                    }
                } catch (Throwable t) { }
                return null;
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url != null && url.startsWith("http")) {
                    if (url.contains("omkhjcg686yv-lab.github.io")) return false;
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) {}
                    return true;
                }
                return false;
            }
            @Override
            public void onPageFinished(WebView view, String url) {
                if (splash != null) splash.setVisibility(View.GONE);
            }
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                // لو عملية رسم الويب ماتت (نفاد ذاكرة مثلاً) النظام بيقفل التطبيق
                // إلا لو رجعنا true وأعدنا بناء الصفحة بنفسنا
                try {
                    if (web != null) {
                        try { PlaybackService.attach(null); } catch (Throwable t) { }
        try { RadioService.attach(null); } catch (Throwable t) { }
        try { AudioService.attach(null); } catch (Throwable t) { }
                        ViewGroup parent = (ViewGroup) web.getParent();
                        if (parent != null) parent.removeView(web);
                        web.destroy();
                    }
                } catch (Throwable t) { }
                web = null;
                try {
                    recreate();
                } catch (Throwable t) {
                    try { finish(); } catch (Throwable t2) { }
                }
                return true;
            }

            @Override
            public void onReceivedError(WebView view, int code, String desc, String failingUrl) {
                if (splash == null) return;
                splash.setVisibility(View.VISIBLE);
                if (splashTitle != null) splashTitle.setText("مفيش نت");
                if (splashSub != null) splashSub.setText("اتأكد من الاتصال ودوس هنا للمحاولة تاني");
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        PlaybackService.attach(web);
        RadioService.attach(web);
        AudioService.attach(web);
        web.addJavascriptInterface(new NativeBridge(), "MajlisNative");
        String route = getIntent() != null ? getIntent().getStringExtra("route") : null;
        web.loadUrl(homeUrl() + (route != null && route.startsWith("#/") ? route : ""));

        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        LinearLayout sp = new LinearLayout(this);
        sp.setOrientation(LinearLayout.VERTICAL);
        sp.setGravity(Gravity.CENTER);
        sp.setBackgroundColor(Color.parseColor("#0b0d0a"));
        TextView t = new TextView(this);
        t.setText("مجلس القراء");
        t.setTextColor(Color.parseColor("#e6d6a8"));
        t.setTextSize(26);
        t.setTypeface(Typeface.DEFAULT_BOLD);
        TextView sub = new TextView(this);
        sub.setText("القرآن والأذكار ومواقيت الصلاة");
        sub.setTextColor(Color.parseColor("#8a8468"));
        sub.setTextSize(13);
        sp.addView(t);
        sp.addView(sub);
        splashTitle = t;
        splashSub = sub;
        sp.setOnClickListener(new View.OnClickListener() {
            public void onClick(View v) {
                if (splashTitle != null) splashTitle.setText("مجلس القراء");
                if (splashSub != null) splashSub.setText("القرآن والأذكار ومواقيت الصلاة");
                if (web != null) web.loadUrl(homeUrl());
            }
        });
        splash = sp;
        root.addView(sp, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);

        // إشعارات: نطلب الإذن (أندرويد ١٣+) ونشغّل الفحص الدوري
        try {
            if (android.os.Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 7);
            }
        } catch (Exception e) { }
        try { startService(new Intent(this, NotifyService.class)); } catch (Exception e) { }
    }

    public class NativeBridge {
        @android.webkit.JavascriptInterface
        public void setNowPlaying(final String title, final String artist) {
            // الإذاعة كمان بتحتاج خدمة في المقدمة — وإلا النظام بيقتل العملية والصوت يفصل
            // (المسار الأصلي RadioService بيشتغل لوحده، لكن مسار HLS جوه الـWebView لازم الخدمة دي)
            try {
                runOnUiThread(new Runnable() {
                    public void run() {
                        try { PlaybackService.start(MainActivity.this, title, artist); }
                        catch (Throwable t) { }
                    }
                });
            } catch (Throwable t) { }
        }
        @android.webkit.JavascriptInterface
        public void stopped() {
            try {
                runOnUiThread(new Runnable() {
                    public void run() {
                        try { PlaybackService.stopPlaybackStatic(MainActivity.this); }
                        catch (Throwable t) { }
                    }
                });
            } catch (Throwable t) { }
        }
        @android.webkit.JavascriptInterface
        public boolean isNative() { return true; }

        @android.webkit.JavascriptInterface
        public void radio(final String url, final String title) {
            try {
                if (url == null || url.length() < 8) return;
                runOnUiThread(new Runnable() {
                    public void run() {
                        try { RadioService.start(MainActivity.this, url, title); } catch (Throwable t) { }
                    }
                });
            } catch (Throwable t) { }
        }

        @android.webkit.JavascriptInterface
        public void radioStop() {
            try {
                runOnUiThread(new Runnable() {
                    public void run() {
                        try { RadioService.stop(MainActivity.this); } catch (Throwable t) { }
                    }
                });
            } catch (Throwable t) { }
        }

        @android.webkit.JavascriptInterface
        public void audio(final String url, final String title, final String artist) {
            try {
                if (url == null || url.length() < 8) return;
                runOnUiThread(new Runnable() {
                    public void run() {
                        try { AudioService.play(MainActivity.this, url, title, artist); } catch (Throwable t) { }
                    }
                });
            } catch (Throwable t) { }
        }

        @android.webkit.JavascriptInterface
        public void audioStop() {
            try {
                runOnUiThread(new Runnable() {
                    public void run() { try { AudioService.stop(MainActivity.this); } catch (Throwable t) { } }
                });
            } catch (Throwable t) { }
        }

        @android.webkit.JavascriptInterface
        public void audioSeek(final int ms) {
            try {
                runOnUiThread(new Runnable() {
                    public void run() {
                        try {
                            Intent i = new Intent(MainActivity.this, AudioService.class);
                            i.setAction(AudioService.A_SEEK);
                            i.putExtra("ms", ms);
                            MainActivity.this.startService(i);
                        } catch (Throwable t) { }
                    }
                });
            } catch (Throwable t) { }
        }

        @android.webkit.JavascriptInterface
        public String audioState() {
            try { return AudioService.getState(); } catch (Throwable t) { return "idle"; }
        }

        @android.webkit.JavascriptInterface
        public String radioState() {
            try { return RadioService.getState(); } catch (Throwable t) { return "idle"; }
        }
        @android.webkit.JavascriptInterface
        public boolean playbackServiceOk() { return !PlaybackService.isUnavailable(); }
    }

    @Override
    protected void onPause() {
        super.onPause();
        // منعملش pause للـWebView: التلاوة/الإذاعة لازم تكمّل والتطبيق في الخلفية
        try {
            if (web != null) {
                web.onResume();          // نلغي أي إيقاف داخلي للـWebView
                web.resumeTimers();      // نضمن إن مؤقتات JS (تتابع الآيات) شغالة
            }
        } catch (Throwable t) { }
    }

    @Override
    protected void onResume() {
        super.onResume();
        try { if (web != null) web.resumeTimers(); } catch (Throwable t) { }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        // نفصل الـWebView عن الخدمة قبل تدميره، وإلا الخدمة بتكلّم ويب فيو ميت
        try { PlaybackService.attach(null); } catch (Throwable t) { }
        try { if (web != null) web.destroy(); } catch (Throwable t) { }
        web = null;
        super.onDestroy();
    }
}
