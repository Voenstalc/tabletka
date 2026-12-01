package expo.modules.alarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build

/**
 * Планирование через AlarmManager.setAlarmClock: сигнал точный, переживает
 * Doze и показывает иконку будильника. Без разрешения — откат на неточный.
 */
object AlarmScheduler {
  private const val ACTION_FIRE = "expo.modules.alarm.FIRE"
  const val EXTRA_ALARM_ID = "alarmId"
  const val SCHEME = "tabletka"

  fun schedule(context: Context, alarm: Alarm) {
    AlarmStore.put(context, alarm)
    scheduleNative(context, alarm)
  }

  fun scheduleNative(context: Context, alarm: Alarm) {
    val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val pending = fireIntent(context, alarm.id)
    val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager.canScheduleExactAlarms()
    try {
      if (exact) {
        manager.setAlarmClock(
          AlarmManager.AlarmClockInfo(alarm.at, showIntent(context, alarm.id)),
          pending
        )
      } else {
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, alarm.at, pending)
      }
    } catch (error: SecurityException) {
      manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, alarm.at, pending)
    }
  }

  fun cancel(context: Context, id: String) {
    AlarmStore.remove(context, id)
    val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    manager.cancel(fireIntent(context, id))
  }

  fun cancelAll(context: Context) {
    val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    AlarmStore.all(context).forEach { manager.cancel(fireIntent(context, it.id)) }
    AlarmStore.clear(context)
  }

  /** Восстановление после перезагрузки или обновления приложения. */
  fun restore(context: Context) {
    val now = System.currentTimeMillis()
    AlarmStore.all(context).forEach { alarm ->
      if (alarm.at > now) {
        scheduleNative(context, alarm)
      } else {
        AlarmStore.remove(context, alarm.id)
      }
    }
  }

  private fun fireIntent(context: Context, id: String): PendingIntent {
    val intent = Intent(context, AlarmReceiver::class.java)
      .setAction(ACTION_FIRE)
      .putExtra(EXTRA_ALARM_ID, id)
    return PendingIntent.getBroadcast(
      context,
      requestCode(id),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  /** Нажатие на иконку будильника в системном статус-баре. */
  private fun showIntent(context: Context, id: String): PendingIntent {
    val intent = appIntent(context, id, null)
    return PendingIntent.getActivity(
      context,
      requestCode(id) + 1,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  fun appIntent(
    context: Context,
    alarmId: String,
    action: String?,
    medicationId: String? = null,
    scheduledAt: String? = null
  ): Intent {
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: Intent(Intent.ACTION_VIEW)
    val builder = Uri.parse("$SCHEME://alarm").buildUpon()
      .appendQueryParameter("alarmId", alarmId)
    if (!action.isNullOrEmpty()) builder.appendQueryParameter("action", action)
    if (!medicationId.isNullOrEmpty()) {
      builder.appendQueryParameter("medicationId", medicationId)
    }
    if (!scheduledAt.isNullOrEmpty()) {
      builder.appendQueryParameter("scheduledAt", scheduledAt)
    }
    launch.action = Intent.ACTION_VIEW
    launch.data = builder.build()
    launch.addFlags(
      Intent.FLAG_ACTIVITY_NEW_TASK or
        Intent.FLAG_ACTIVITY_CLEAR_TOP or
        Intent.FLAG_ACTIVITY_SINGLE_TOP
    )
    return launch
  }

  fun requestCode(id: String): Int = id.hashCode()
}
