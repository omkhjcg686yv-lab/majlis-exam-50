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
import android.media.PlaybackParams;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.webkit.WebView;

/** تشغيل التلاوة بالـMediaPlayer الأصلي — عشان الصوت يكمّل والتطبيق في الخلفية */
public class AudioService extends Service
        implements MediaPlayer.OnPreparedListener, MediaPlayer.OnErrorListener, MediaPlayer.OnCompletionListener {

    public static final String CHANNEL = "tilawa";
    public static final String A_PLAY = "eg.majlis.app.AUDIO_PLAY";
    public static final String A_STOP = "eg.majlis.app.AUDIO_STOP";
    public static final String A_TOGGLE = "eg.majlis.app.AUDIO_TOGGLE";
    public static final String A_SEEK = "eg.majlis.app.AUDIO_SEEK";
    private static final int NID = 3;

    private static volatile WebView webRef;
    private static volatile String state = "idle";
    private static volatile String lastError = "";

    private MediaPlayer mp;
    private String url = "", title = "تلاوة", artist = "";
    private final Handler h = new Handler(Looper.getMainLooper());
    private Runnable ticker;

    public static void attach(WebView w) { webRef = w; }
    public static String getState() { return state; }
    public static String getLastError() { return lastError; }

    public static void play(Context ctx, String u, String t, String a) {
        try {
            Intent i = new Intent(ctx, AudioService.class);
            i.setAction(A_PLAY);
            i.putExtra("url", u);
            i.putExtra("title", t);
            i.putExtra("artist", a);
            try {
                if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i);
                else ctx.startService(i);
            } catch (Throwable t1) {
                try { ctx.startService(i); } catch (Throwable t2) { state = "error"; lastError = "start-failed"; }
            }
        } catch (Throwable t0) { state = "error"; lastError = "start-crashed"; }
    }

    public static void stop(Context ctx) {
        try {
            Intent i = new Intent(ctx, AudioService.class);
            i.setAction(A_STOP);
            try { ctx.startService(i); } catch (Throwable t) { }
        } catch (Throwable t) { }
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        try { ensureChannel(); } catch (Throwable t) { }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try {
            String action = intent != null ? intent.getAction() : A_PLAY;
            if (A_STOP.equals(action)) { release(); state = "idle"; pushState(); stopSelfSafe(); return START_NOT_STICKY; }
            if (A_TOGGLE.equals(action)) { toggle(); return START_NOT_STICKY; }
            if (A_SEEK.equals(action) && intent != null && mp != null) {
                try { mp.seekTo(intent.getIntExtra("ms", 0)); } catch (Throwable t) { }
                return START_NOT_STICKY;
            }
            if (intent != null) {
                String u = intent.getStringExtra("url");
                String t = intent.getStringExtra("title");
                String a = intent.getStringExtra("artist");
                if (u != null) url = u;
                if (t != null) title = t;
                if (a != null) artist = a;
            }
            state = "preparing";
            lastError = "";
            startForegroundSafe();
            prepare();
            return START_NOT_STICKY;
        } catch (Throwable t) {
            state = "error"; lastError = "cmd:" + t.getClass().getSimpleName();
            pushState(); stopSelfSafe();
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
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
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
            state = "error"; lastError = "prepare:" + t.getClass().getSimpleName();
            pushState(); stopSelfSafe();
        }
    }

    @Override
    public void onPrepared(MediaPlayer p) {
        try {
            p.start();
            state = "playing";
            update(); pushState();
            startTicker();
        } catch (Throwable t) {
            state = "error"; lastError = "start:" + t.getClass().getSimpleName();
            pushState(); stopSelfSafe();
        }
    }

    private void startTicker() {
        stopTicker();
        ticker = new Runnable() {
            public void run() {
                try {
                    if (mp != null && mp.isPlaying()) {
                        final int pos = mp.getCurrentPosition();
                        final int dur = mp.getDuration();
                        final WebView w = webRef;
                        if (w != null) {
                            w.post(new Runnable() {
                                public void run() {
                                    try {
                                        w.evaluateJavascript("window.__majlisAudioTime&&window.__majlisAudioTime(" + pos + "," + dur + ")", null);
                                    } catch (Throwable t) { }
                                }
                            });
                        }
                        h.postDelayed(this, 700);
                    } else {
                        h.postDelayed(this, 700);
                    }
                } catch (Throwable t) { }
            }
        };
        h.postDelayed(ticker, 700);
    }

    private void stopTicker() {
        try { if (ticker != null) h.removeCallbacks(ticker); } catch (Throwable t) { }
        ticker = null;
    }

    @Override
    public boolean onError(MediaPlayer p, int what, int extra) {
        state = "error"; lastError = "media:" + what + "/" + extra;
        pushState(); stopSelfSafe();
        return true;
    }

    @Override
    public void onCompletion(MediaPlayer p) {
        state = "idle";
        pushDone();
        stopSelfSafe();
    }

    private void toggle() {
        try {
            if (mp == null) return;
            if (mp.isPlaying()) { mp.pause(); state = "paused"; }
            else { mp.start(); state = "playing"; }
            update(); pushState();
        } catch (Throwable t) { }
    }

    private void release() {
        stopTicker();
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
    public void onDestroy() { release(); state = "idle"; super.onDestroy(); }

    private void startForegroundSafe() {
        try { startForeground(NID, build()); } catch (Throwable t) { }
    }

    private void update() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NID, build());
        } catch (Throwable t) { }
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "التلاوة", NotificationManager.IMPORTANCE_LOW);
        ch.setShowBadge(false);
        nm.createNotificationChannel(ch);
    }

    private Notification build() {
        ensureChannel();
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int pf = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) pf |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(this, 5001, open, pf);
        Intent tog = new Intent(this, AudioService.class); tog.setAction(A_TOGGLE);
        PendingIntent ptog = PendingIntent.getService(this, 5002, tog, pf);
        Intent stp = new Intent(this, AudioService.class); stp.setAction(A_STOP);
        PendingIntent pstp = PendingIntent.getService(this, 5003, stp, pf);

        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(this, CHANNEL);
        else b = new Notification.Builder(this);
        b.setContentTitle(title == null ? "تلاوة" : title)
                .setContentText(artist == null ? "" : artist)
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

    private void pushState() {
        final String s = state, e = lastError;
        final WebView w = webRef;
        if (w == null) return;
        try {
            w.post(new Runnable() {
                public void run() {
                    try { w.evaluateJavascript("window.__majlisAudioState&&window.__majlisAudioState('" + s + "','" + e + "')", null); }
                    catch (Throwable t) { }
                }
            });
        } catch (Throwable t) { }
    }

    private void pushDone() {
        final WebView w = webRef;
        if (w == null) return;
        try {
            w.post(new Runnable() {
                public void run() {
                    try { w.evaluateJavascript("window.__majlisAudioDone&&window.__majlisAudioDone()", null); }
                    catch (Throwable t) { }
                }
            });
        } catch (Throwable t) { }
    }
}
