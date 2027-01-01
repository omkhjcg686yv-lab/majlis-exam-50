package eg.majlis.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.webkit.WebView;

/** تشغيل الإذاعة بالـMediaPlayer الأصلي — مش من الـWebView */
public class RadioService extends Service
        implements MediaPlayer.OnPreparedListener, MediaPlayer.OnErrorListener, MediaPlayer.OnCompletionListener {

    public static final String CHANNEL = "radio";
    public static final String A_START = "eg.majlis.app.RADIO_START";
    public static final String A_STOP = "eg.majlis.app.RADIO_STOP";
    public static final String A_TOGGLE = "eg.majlis.app.RADIO_TOGGLE";
    private static final int NID = 2;

    private static volatile WebView webRef;
    private static volatile String state = "idle";   // idle | preparing | playing | paused | error
    private static volatile String lastError = "";

    private MediaPlayer mp;
    private String url = "";
    private String title = "إذاعة";

    public static void attach(WebView w) { webRef = w; }
    public static String getState() { return state; }
    public static String getLastError() { return lastError; }

    public static void start(Context ctx, String u, String t) {
        try {
            Intent i = new Intent(ctx, RadioService.class);
            i.setAction(A_START);
            i.putExtra("url", u);
            i.putExtra("title", t);
            try {
                if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i);
                else ctx.startService(i);
            } catch (Throwable t1) {
                // أندرويد ١٢+ بيرفض لو التطبيق مش في المقدمة — بنجرّب الطريقة القديمة
                try { ctx.startService(i); } catch (Throwable t2) { state = "error"; lastError = "start-failed"; }
            }
        } catch (Throwable t0) {
            state = "error"; lastError = "start-crashed";
        }
    }

    public static void stop(Context ctx) {
        try {
            Intent i = new Intent(ctx, RadioService.class);
            i.setAction(A_STOP);
            try { ctx.startService(i); } catch (Throwable t) { }
        } catch (Throwable t) { }
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        try { ensureChannel(); } catch (Throwable t) { }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try {
            String action = intent != null ? intent.getAction() : A_START;
            if (A_STOP.equals(action)) {
                release();
                state = "idle";
                push();
                stopSelfSafe();
                return START_NOT_STICKY;
            }
            if (A_TOGGLE.equals(action)) {
                toggle();
                return START_NOT_STICKY;
            }
            if (intent != null) {
                String u = intent.getStringExtra("url");
                String t = intent.getStringExtra("title");
                if (u != null) url = u;
                if (t != null) title = t;
            }
            state = "preparing";
            lastError = "";
            startForegroundSafe();
            prepare();
            return START_NOT_STICKY;
        } catch (Throwable t) {
            state = "error";
            lastError = "cmd:" + t.getClass().getSimpleName();
            push();
            stopSelfSafe();
            return START_NOT_STICKY;
        }
    }

    private void prepare() {
        release();
        try {
            mp = new MediaPlayer();
            if (Build.VERSION.SDK_INT >= 21) {
                mp.setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build());
            } else {
                mp.setAudioStreamType(android.media.AudioManager.STREAM_MUSIC);
                // الصوت يكمّل والشاشة مقفولة
                try { mp.setWakeMode(getApplicationContext(), android.os.PowerManager.PARTIAL_WAKE_LOCK); } catch (Throwable t) { }
            }
            mp.setOnPreparedListener(this);
            mp.setOnErrorListener(this);
            mp.setOnCompletionListener(this);
            mp.setDataSource(url);
            mp.prepareAsync();
        } catch (Throwable t) {
            state = "error";
            lastError = "prepare:" + t.getClass().getSimpleName();
            push();
            stopSelfSafe();
        }
    }

    @Override
    public void onPrepared(MediaPlayer p) {
        try {
            p.start();
            state = "playing";
            update();
            push();
        } catch (Throwable t) {
            state = "error";
            lastError = "start:" + t.getClass().getSimpleName();
            push();
            stopSelfSafe();
        }
    }

    @Override
    public boolean onError(MediaPlayer p, int what, int extra) {
        state = "error";
        lastError = "media:" + what + "/" + extra;
        push();
        stopSelfSafe();
        return true;
    }

    @Override
    public void onCompletion(MediaPlayer p) {
        state = "idle";
        push();
        stopSelfSafe();
    }

    private void toggle() {
        try {
            if (mp == null) return;
            if (mp.isPlaying()) { mp.pause(); state = "paused"; }
            else { mp.start(); state = "playing"; }
            update();
            push();
        } catch (Throwable t) { }
    }

    private void release() {
        try { if (mp != null) { try { mp.stop(); } catch (Throwable t) { } mp.reset(); mp.release(); } } catch (Throwable t) { }
        mp = null;
    }

    private void stopSelfSafe() {
        try {
            if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
            else stopForeground(true);
        } catch (Throwable t) { }
        try { stopSelf(); } catch (Throwable t) { }
    }

    @Override
    public void onDestroy() {
        release();
        state = "idle";
        super.onDestroy();
    }

    private void startForegroundSafe() {
        try { startForeground(NID, build("بيحمّل…")); }
        catch (Throwable t) {
            // حتى لو الإشعار فشل، بنكمّل بالصوت — من غير ما نقفل التطبيق
        }
    }

    private void update() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NID, build(state.equals("playing") ? "بيبثّ دلوقتي" : "متوقف مؤقتًا"));
        } catch (Throwable t) { }
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "الإذاعة", NotificationManager.IMPORTANCE_LOW);
        ch.setShowBadge(false);
        nm.createNotificationChannel(ch);
    }

    private Notification build(String sub) {
        ensureChannel();
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int pf = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) pf |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(this, 4001, open, pf);

        Intent tog = new Intent(this, RadioService.class);
        tog.setAction(A_TOGGLE);
        PendingIntent ptog = PendingIntent.getService(this, 4002, tog, pf);

        Intent stp = new Intent(this, RadioService.class);
        stp.setAction(A_STOP);
        PendingIntent pstp = PendingIntent.getService(this, 4003, stp, pf);

        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(this, CHANNEL);
        else b = new Notification.Builder(this);
        b.setContentTitle(title == null ? "إذاعة" : title)
                .setContentText(sub)
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setOngoing(state.equals("playing"))
                .setContentIntent(pi)
                .setVisibility(Notification.VISIBILITY_PUBLIC);
        try {
            b.addAction(new Notification.Action.Builder(android.R.drawable.ic_media_pause, "تشغيل/إيقاف", ptog).build());
            b.addAction(new Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel, "إيقاف", pstp).build());
            if (Build.VERSION.SDK_INT >= 21) b.setStyle(new Notification.MediaStyle().setShowActionsInCompactView(0, 1));
        } catch (Throwable t) { }
        return b.build();
    }

    private void push() {
        final String s = state;
        final String e = lastError;
        final WebView w = webRef;
        if (w == null) return;
        try {
            w.post(new Runnable() {
                public void run() {
                    try {
                        w.evaluateJavascript("window.__majlisRadioState&&window.__majlisRadioState('" + s + "','" + e + "')", null);
                    } catch (Throwable t) { }
                }
            });
        } catch (Throwable t) { }
    }
}
