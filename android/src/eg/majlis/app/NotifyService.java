package eg.majlis.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.IBinder;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;

public class NotifyService extends Service {
    private static final String FEED = "https://omkhjcg686yv-lab.github.io/majlis-exam-50/majlis/content/notify.json";
    private static final String API = "https://majlis-al-qurra-production.up.railway.app/api/events";
    private static final String CHANNEL = "majlis";
    private static final int ALARM_MINUTES = 15;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        new Thread(new Runnable() {
            public void run() {
                try { check(); } catch (Exception e) { }
                stopSelf();
            }
        }).start();
        scheduleNext(this);
        return START_NOT_STICKY;
    }

    public static void scheduleNext(Context ctx) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            Intent i = new Intent(ctx, NotifyService.class);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pi = PendingIntent.getService(ctx, 1001, i, flags);
            long when = System.currentTimeMillis() + ALARM_MINUTES * 60L * 1000L;
            if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pi);
            else am.set(AlarmManager.RTC_WAKEUP, when, pi);
        } catch (Exception e) { }
    }

    private void check() throws Exception {
        // ١) أحداث حقيقية من السيرفر  ٢) لو وقع، الملف الثابت
        try {
            String body = get(API + "?t=" + System.currentTimeMillis());
            JSONObject root = new JSONObject(body);
            if (root.optBoolean("ok") && root.optJSONArray("items") != null && root.optJSONArray("items").length() > 0) {
                dispatch(root);
                return;
            }
        } catch (Throwable t) { }
        dispatch(new JSONObject(get(FEED + "?t=" + System.currentTimeMillis())));
    }

    private String get(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(15000);
        c.setRequestProperty("User-Agent", "MajlisApp/1.0");
        StringBuilder sb = new StringBuilder();
        BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
        String line;
        while ((line = r.readLine()) != null) sb.append(line);
        r.close();
        c.disconnect();
        return sb.toString();
    }

    private void dispatch(JSONObject root) throws Exception {
        JSONArray items = root.optJSONArray("items");
        if (items == null || items.length() == 0) return;
        SharedPreferences sp = getSharedPreferences("majlis", MODE_PRIVATE);
        String seen = sp.getString("seen", "");
        int sent = 0;
        for (int i = 0; i < items.length() && sent < 2; i++) {
            JSONObject it = items.getJSONObject(i);
            String id = it.optString("id", "");
            if (id.isEmpty() || seen.contains("|" + id + "|")) continue;
            post(it.optString("title", "مجلس القراء"), it.optString("body", ""), it.optString("url", ""));
            seen = seen + "|" + id + "|";
            sp.edit().putString("seen", seen).apply();
            sent++;
        }
    }

    private void legacyCheck() throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(FEED + "?t=" + System.currentTimeMillis()).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(15000);
        c.setRequestProperty("User-Agent", "MajlisApp/1.0");
        StringBuilder sb = new StringBuilder();
        BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
        String line;
        while ((line = r.readLine()) != null) sb.append(line);
        r.close();
        c.disconnect();

        JSONObject root = new JSONObject(sb.toString());
        JSONArray items = root.optJSONArray("items");
        if (items == null || items.length() == 0) return;

        SharedPreferences sp = getSharedPreferences("majlis", MODE_PRIVATE);
        String seen = sp.getString("seen", "");
        for (int i = 0; i < items.length(); i++) {
            JSONObject it = items.getJSONObject(i);
            String id = it.optString("id", "");
            if (id.isEmpty() || seen.contains("|" + id + "|")) continue;
            String title = it.optString("title", "مجلس القراء");
            String body = it.optString("body", "");
            String url = it.optString("url", "");
            post(title, body, url);
            seen = seen + "|" + id + "|";
            sp.edit().putString("seen", seen).apply();
            break;
        }
    }

    private void post(String title, String body, String url) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "إشعارات مجلس القراء", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("امتحان جديد، رسالة في المجلس، تذكير");
            ch.enableLights(true);
            ch.setLightColor(Color.parseColor("#d6b160"));
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (url != null && url.startsWith("#/")) open.putExtra("route", url);
        else if (url != null && url.startsWith("http")) {
            open = new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(url));
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        }
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(this, 2002, open, flags);

        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(this, CHANNEL);
        else b = new Notification.Builder(this);
        b.setContentTitle(title)
         .setContentText(body)
         .setSmallIcon(android.R.drawable.ic_dialog_info)
         .setAutoCancel(true)
         .setContentIntent(pi);
        if (Build.VERSION.SDK_INT >= 21) b.setColor(Color.parseColor("#d6b160"));
        nm.notify((int) (System.currentTimeMillis() % 100000), b.build());
    }
}
