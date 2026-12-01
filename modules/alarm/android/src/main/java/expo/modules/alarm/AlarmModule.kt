package expo.modules.alarm

import android.app.AlarmManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * JS-обёртка будильника: планирование, отмена, остановка звонка и статус
 * системных разрешений.
 */
class AlarmModule : Module() {

  private val context: Context
    get() = appContext.reactContext
      ?: throw IllegalStateException("React context is not available")

  override fun definition() = ModuleDefinition {
    Name("Alarm")

    AsyncFunction("schedule") { options: Map<String, Any?> ->
      val alarm = Alarm.fromMap(options)
        ?: throw IllegalArgumentException("Alarm payload is invalid")
      AlarmScheduler.schedule(context, alarm)
    }

    AsyncFunction("cancel") { id: String ->
      AlarmScheduler.cancel(context, id)
    }

    AsyncFunction("cancelForDose") { medicationId: String, scheduledAt: String ->
      AlarmStore.all(context)
        .filter { it.medicationId == medicationId && it.scheduledAt == scheduledAt }
        .forEach { AlarmScheduler.cancel(context, it.id) }
    }

    AsyncFunction("cancelAll") {
      AlarmScheduler.cancelAll(context)
    }

    AsyncFunction("stop") {
      AlarmService.silence(context)
    }

    AsyncFunction("scheduleTest") { delaySeconds: Int, durationSeconds: Int ->      val now = System.currentTimeMillis()
      AlarmScheduler.schedule(
        context,
        Alarm(
          id = "test|$now",
          at = now + delaySeconds.coerceIn(1, 60) * 1000L,
          medicationId = "",
          scheduledAt = "",
          title = "Проверка будильника",
          body = "Так будет звонить напоминание о приёме.",
          sound = true,
          vibrate = true,
          durationSeconds = durationSeconds.coerceIn(
            Alarm.MIN_DURATION,
            Alarm.MAX_DURATION
          ),
          snoozeMinutes = 15
        )
      )
    }

    Function("getPending") {
      AlarmStore.all(context).map { it.toMap() }
    }

    Function("getStatus") {
      mapOf(
        "supported" to true,
        "exactAlarm" to canScheduleExactAlarms(),
        "fullScreenIntent" to canUseFullScreenIntent(context)
      )
    }

    AsyncFunction("openFullScreenIntentSettings") {
      val intent = if (
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE
      ) {
        Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT)
          .setData(Uri.parse("package:${context.packageName}"))
      } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
          .setData(Uri.parse("package:${context.packageName}"))
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    AsyncFunction("openExactAlarmSettings") {
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM)
          .setData(Uri.parse("package:${context.packageName}"))
      } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
          .setData(Uri.parse("package:${context.packageName}"))
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    OnCreate {
      appContext.reactContext?.let { createChannel(it) }
    }
  }

  private fun canScheduleExactAlarms(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    return manager.canScheduleExactAlarms()
  }
}
