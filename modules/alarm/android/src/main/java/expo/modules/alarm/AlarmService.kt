package expo.modules.alarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.media.AudioAttributes
import android.media.Ringtone
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/**
 * Foreground-сервис, который звонит как будильник: зацикленный системный звук
 * будильника через поток STREAM_ALARM, вибрация и полноэкранное уведомление.
 */
class AlarmService : Service() {

  companion object {
    const val CHANNEL_ID = "dose-alarm"
    const val EXTRA_ALARM_ID = "alarmId"
    private const val NOTIFICATION_ID = 4201

    fun silence(context: Context) {
      context.stopService(Intent(context, AlarmService::class.java))
    }
  }

  private var ringtone: Ringtone? = null
  private var vibrator: Vibrator? = null
  private var handler: Handler? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var current: Alarm? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    createChannel(this)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val alarmId = intent?.getStringExtra(EXTRA_ALARM_ID)
    val alarm = alarmId?.let { AlarmStore.get(this, it) }
    if (alarm == null) {
      startForeground(NOTIFICATION_ID, emptyNotification())
      stopSelf()
      return START_NOT_STICKY
    }
    AlarmStore.remove(this, alarm.id)
    current = alarm
    startRinging(alarm)
    val notification = buildNotification(alarm, ringing = true)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(
        NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
      )
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
    handler = Handler(Looper.getMainLooper()).also { h ->
      h.postDelayed({ finishRinging(alarm) }, alarm.durationSeconds * 1000L)
    }
    return START_NOT_STICKY
  }

  override fun onDestroy() {
    stopRinging()
    super.onDestroy()
  }

  private fun startRinging(alarm: Alarm) {
    stopRinging()
    if (alarm.sound) {
      val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      if (uri != null) {
        val tone = RingtoneManager.getRingtone(this, uri)
        tone?.audioAttributes = AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
          tone?.isLooping = true
        }
        tone?.play()
        ringtone = tone
      }
    }
    if (alarm.vibrate) {
      val device = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        getSystemService(VibratorManager::class.java).defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        getSystemService(Vibrator::class.java)
      }
      val pattern = longArrayOf(0, 700, 500)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        device.vibrate(VibrationEffect.createWaveform(pattern, 0))
      } else {
        @Suppress("DEPRECATION")
        device.vibrate(pattern, 0)
      }
      vibrator = device
    }
    val manager = getSystemService(PowerManager::class.java)
    wakeLock = manager
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "tabletka:alarm")
      .apply { acquire(alarm.durationSeconds * 1000L + 5_000L) }
  }

  private fun stopRinging() {
    ringtone?.stop()
    ringtone = null
    vibrator?.cancel()
    vibrator = null
    handler?.removeCallbacksAndMessages(null)
    handler = null
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
  }

  /** Звонок завершён по таймеру: тишина, но уведомление остаётся. */
  private fun finishRinging(alarm: Alarm) {
    stopRinging()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      stopForeground(STOP_FOREGROUND_DETACH)
    } else {
      @Suppress("DEPRECATION")
      stopForeground(false)
    }
    val manager = getSystemService(NotificationManager::class.java)
    manager.notify(NOTIFICATION_ID, buildNotification(alarm, ringing = false))
    stopSelf()
  }

  private fun buildNotification(alarm: Alarm, ringing: Boolean): Notification {
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }

    builder
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(alarm.title)
      .setContentText(alarm.body)
      .setCategory(Notification.CATEGORY_ALARM)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setShowWhen(true)
      .setWhen(alarm.at)
      .setOngoing(ringing)
      .setAutoCancel(!ringing)
      .setOnlyAlertOnce(true)
      .setContentIntent(activityIntent(alarm, null))

    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      @Suppress("DEPRECATION")
      builder.setPriority(Notification.PRIORITY_MAX)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
    }
    if (ringing && canUseFullScreenIntent(this)) {
      builder.setFullScreenIntent(activityIntent(alarm, null), true)
    }

    builder.addAction(action("Принял", activityIntent(alarm, "take")))
    builder.addAction(action("Отложить", snoozeIntent(alarm)))
    builder.addAction(action("Пропустить", activityIntent(alarm, "skip")))

    return builder.build()
  }

  private fun emptyNotification(): Notification {
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }
    return builder
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle("Таблетка")
      .build()
  }

  private fun action(title: String, intent: PendingIntent): Notification.Action =
    Notification.Action.Builder(null as Icon?, title, intent).build()

  private fun activityIntent(alarm: Alarm, action: String?): PendingIntent {
    val intent = AlarmScheduler.appIntent(
      this,
      alarm.id,
      action,
      alarm.medicationId,
      alarm.scheduledAt
    )
    return PendingIntent.getActivity(
      this,
      AlarmScheduler.requestCode(alarm.id) + (action?.hashCode() ?: 0) * 31 + 7,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  private fun snoozeIntent(alarm: Alarm): PendingIntent {
    val intent = Intent(this, AlarmActionReceiver::class.java)
      .setAction(AlarmActionReceiver.ACTION_SNOOZE)
      .putExtra("alarmId", alarm.id)
      .putExtra("medicationId", alarm.medicationId)
      .putExtra("scheduledAt", alarm.scheduledAt)
      .putExtra("title", alarm.title)
      .putExtra("body", alarm.body)
      .putExtra("sound", alarm.sound)
      .putExtra("vibrate", alarm.vibrate)
      .putExtra("durationSeconds", alarm.durationSeconds)
      .putExtra("snoozeMinutes", alarm.snoozeMinutes)
    return PendingIntent.getBroadcast(
      this,
      AlarmScheduler.requestCode("snooze${alarm.id}"),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }
}

fun createChannel(context: Context) {
  if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
  val manager = context.getSystemService(NotificationManager::class.java) ?: return
  if (manager.getNotificationChannel(AlarmService.CHANNEL_ID) != null) return
  val channel = NotificationChannel(
    AlarmService.CHANNEL_ID,
    "Сигнал приёма",
    NotificationManager.IMPORTANCE_HIGH
  ).apply {
    description = "Звонок в момент приёма лекарства"
    lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    setSound(null, null)
    enableVibration(false)
    setBypassDnd(true)
    setShowBadge(true)
  }
  manager.createNotificationChannel(channel)
}

fun canUseFullScreenIntent(context: Context): Boolean {
  if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return true
  val manager = context.getSystemService(NotificationManager::class.java) ?: return false
  return manager.canUseFullScreenIntent()
}
