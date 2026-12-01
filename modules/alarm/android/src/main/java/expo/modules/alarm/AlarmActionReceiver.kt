package expo.modules.alarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Кнопка «Отложить» в уведомлении: тишина сразу, новый сигнал — без запуска UI.
 */
class AlarmActionReceiver : BroadcastReceiver() {

  companion object {
    const val ACTION_SNOOZE = "expo.modules.alarm.SNOOZE"
  }

  override fun onReceive(context: Context, intent: Intent) {
    AlarmService.silence(context)
    if (intent.action != ACTION_SNOOZE) return

    val baseId = intent.getStringExtra("alarmId") ?: return
    val minutes = intent.getIntExtra("snoozeMinutes", 15).coerceIn(1, 120)
    val at = System.currentTimeMillis() + minutes * 60_000L
    val alarm = Alarm(
      id = "$baseId#snooze$at",
      at = at,
      medicationId = intent.getStringExtra("medicationId") ?: "",
      scheduledAt = intent.getStringExtra("scheduledAt") ?: "",
      title = intent.getStringExtra("title") ?: "Пора принять лекарство",
      body = "Отложено на $minutes мин",
      sound = intent.getBooleanExtra("sound", true),
      vibrate = intent.getBooleanExtra("vibrate", true),
      durationSeconds = intent.getIntExtra("durationSeconds", Alarm.DEFAULT_DURATION),
      snoozeMinutes = minutes
    )
    AlarmScheduler.schedule(context, alarm)
  }
}
