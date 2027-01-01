package eg.majlis.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** بعد ما الجهاز يرستَر، بنعيد جدولة فحص الإشعارات */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        try {
            NotifyService.scheduleNext(ctx);
            Intent i = new Intent(ctx, NotifyService.class);
            try { ctx.startService(i); } catch (Throwable t) { }
        } catch (Throwable t) { }
    }
}
