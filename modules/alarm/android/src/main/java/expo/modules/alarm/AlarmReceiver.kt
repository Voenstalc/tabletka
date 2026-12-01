package expo.modules.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build

/** Точный сигнал сработал: поднимаем foreground-сервис со звонком. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getStringExtra(AlarmScheduler.EXTRA_ALARM_ID) ?: return
    val service = Intent(context, AlarmService::class.java)
      .putExtra(AlarmService.EXTRA_ALARM_ID, id)
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(service)
      } else {
        context.startService(service)
      }
    } catch (error: Exception) {
      // Android 12+ может запретить старт сервиса из фона, если точные
      // будильники запрещены; сигнал тогда не прозвучит, но приложение
      // не должно падать.
    }
  }
}
