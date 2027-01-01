package eg.majlis.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.IBinder;
import android.webkit.WebView;

public class PlaybackService extends Service {
    public static final String CHANNEL = "playback";
    public static final String ACTION_TOGGLE = "eg.majlis.app.TOGGLE";
    public static final String ACTION_STOP = "eg.majlis.app.STOP";
    public static final String ACTION_START = "eg.majlis.app.START";

    private static volatile WebView webRef;
    private static volatile boolean running = false;
    private static volatile boolean unavailable = false;   // الخدمة فشلت مرة → الواجهة تكمّل بالصوت بتاعها
    private android.os.PowerManager.WakeLock wl;
    private String lastTitle = "مجلس القراء";
    private String lastArtist = "";

    // WakeLock جزئي: الشاشة تنطفى والتطبيق في الخلفية والصوت يكمّل
    private void wakeOn() {
        try {
            if (wl == null) {
                android.os.PowerManager pm = (android.os.PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wl = pm.newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK, "majlis:playback");
                    wl.setReferenceCounted(false);
                }
            }
            if (wl != null && !wl.isHeld()) wl.acquire();
        } catch (Throwable t) { }
    }

    private void wakeOff() {
        try { if (wl != null && wl.isHeld()) wl.release(); } catch (Throwable t) { }
    }

    private void goForeground() {
        Notification n = build();
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(1, n, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(1, n);
            }
        } catch (Throwable t) {
            try { startForeground(1, n); } catch (Throwable t2) { }
        }
    }
    private String title = "مجلس القراء";
    private String artist = "";
    private boolean playing = true;

    public static void attach(WebView w) { webRef = w; }
    public static boolean isRunning() { return running; }
    public static boolean isUnavailable() { return unavailable; }

    @Override
    public void onCreate() {
        super.onCreate();
        try { ensureChannel(); } catch (Exception e) { }
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "التلاوة شغالة", NotificationManager.IMPORTANCE_LOW);
        ch.setShowBadge(false);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        ch.setSound(null, null);
        nm.createNotificationChannel(ch);
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try {
            return handle(intent);
        } catch (Throwable t) {
            // أي فشل هنا مايصحّش يقفل التطبيق — الصوت بيكمّل من الويب فيو
            unavailable = true;
            running = false;
            try { stopSelf(); } catch (Throwable ignored) { }
            return START_NOT_STICKY;
        }
    }

    private int handle(Intent intent) {
        String action = intent != null ? intent.getAction() : ACTION_START;
        if (intent != null) {
            String t = intent.getStringExtra("title");
            String a = intent.getStringExtra("artist");
            if (t != null) title = t;
            if (a != null) artist = a;
        }
        if (ACTION_STOP.equals(action)) {
            js("window.__majlisNativeAction && window.__majlisNativeAction('stop')");
            stopPlayback();
            return START_NOT_STICKY;
        }
        if (ACTION_TOGGLE.equals(action)) {
            playing = !playing;
            js("window.__majlisNativeAction && window.__majlisNativeAction('toggle')");
            update();
            return START_STICKY;
        }
        playing = true;
        running = true;
        lastTitle = title;
        lastArtist = artist;
        wakeOn();
        goForeground();
        return START_STICKY;
    }

    public static void start(Context ctx, String title, String artist) {
        if (unavailable) return;
        Intent i = new Intent(ctx, PlaybackService.class);
        i.setAction(ACTION_START);
        i.putExtra("title", title);
        i.putExtra("artist", artist);
        try {
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i);
            else ctx.startService(i);
        } catch (Throwable t) {
            // أندرويد ١٢+ بيرفض تشغيل خدمة في المقدمة من الخلفية — بنكمّل عادي
            try { ctx.startService(i); }
            catch (Throwable t2) { unavailable = true; }
        }
    }

    public static void stopPlaybackStatic(Context ctx) {
        Intent i = new Intent(ctx, PlaybackService.class);
        i.setAction(ACTION_STOP);
        try { ctx.startService(i); } catch (Exception e) {}
    }

    private void stopPlayback() {
        running = false;
        playing = false;
        wakeOff();
        try {
            if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
            else stopForeground(true);
        } catch (Exception e) {}
        stopSelf();
    }

    private void js(String code) {
        final WebView w = webRef;
        if (w == null) return;
        try {
            w.post(new Runnable() {
                public void run() {
                    try { w.evaluateJavascript(code, null); } catch (Exception e) {}
                }
            });
        } catch (Exception e) {}
    }

    private void update() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            nm.notify(1, build());
        } catch (Exception e) {}
    }

    private Notification build() {
        try { ensureChannel(); } catch (Exception e) { }
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int pf = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) pf |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(this, 3003, open, pf);

        Intent tog = new Intent(this, PlaybackService.class);
        tog.setAction(ACTION_TOGGLE);
        PendingIntent ptog = PendingIntent.getService(this, 3004, tog, pf);

        Intent stp = new Intent(this, PlaybackService.class);
        stp.setAction(ACTION_STOP);
        PendingIntent pstp = PendingIntent.getService(this, 3005, stp, pf);

        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(this, CHANNEL);
        else b = new Notification.Builder(this);
        b.setContentTitle(title)
         .setContentText(artist)
         .setSmallIcon(android.R.drawable.ic_media_play)
         .setOngoing(playing)
         .setContentIntent(pi)
         .setVisibility(Notification.VISIBILITY_PUBLIC);
        if (Build.VERSION.SDK_INT >= 21) b.setColor(Color.parseColor("#d6b160"));
        b.addAction(new Notification.Action.Builder(
            android.R.drawable.ic_media_play, playing ? "إيقاف مؤقت" : "تشغيل", ptog).build());
        b.addAction(new Notification.Action.Builder(
            android.R.drawable.ic_menu_close_clear_cancel, "إيقاف", pstp).build());
        if (Build.VERSION.SDK_INT >= 21) {
            try { b.setStyle(new Notification.MediaStyle().setShowActionsInCompactView(0, 1)); }
            catch (Throwable t) { }
        }
        try {
            return b.build();
        } catch (Throwable t) {
            Notification.Builder fb = (Build.VERSION.SDK_INT >= 26)
                ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
            fb.setContentTitle(title == null ? "مجلس القراء" : title)
              .setSmallIcon(android.R.drawable.ic_media_play)
              .setOngoing(true);
            return fb.build();
        }
    }
}
