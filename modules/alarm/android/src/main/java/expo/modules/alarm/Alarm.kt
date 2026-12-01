package expo.modules.alarm

import org.json.JSONObject

/**
 * Один запланированный сигнал. Идентификатор строится из лекарства и времени
 * приёма, поэтому повторное планирование заменяет прежний сигнал.
 */
data class Alarm(
  val id: String,
  val at: Long,
  val medicationId: String,
  val scheduledAt: String,
  val title: String,
  val body: String,
  val sound: Boolean,
  val vibrate: Boolean,
  val durationSeconds: Int,
  val snoozeMinutes: Int
) {
  fun toJson(): JSONObject = JSONObject().apply {
    put("id", id)
    put("at", at)
    put("medicationId", medicationId)
    put("scheduledAt", scheduledAt)
    put("title", title)
    put("body", body)
    put("sound", sound)
    put("vibrate", vibrate)
    put("durationSeconds", durationSeconds)
    put("snoozeMinutes", snoozeMinutes)
  }

  fun toMap(): Map<String, Any?> = mapOf(
    "id" to id,
    "at" to at,
    "medicationId" to medicationId,
    "scheduledAt" to scheduledAt,
    "title" to title,
    "body" to body,
    "sound" to sound,
    "vibrate" to vibrate,
    "durationSeconds" to durationSeconds,
    "snoozeMinutes" to snoozeMinutes
  )

  companion object {
    const val DEFAULT_DURATION = 60
    const val MIN_DURATION = 5
    const val MAX_DURATION = 600

    fun fromMap(map: Map<String, Any?>): Alarm? {
      val id = map["id"] as? String ?: return null
      val at = (map["at"] as? Number)?.toLong() ?: return null
      return Alarm(
        id = id,
        at = at,
        medicationId = map["medicationId"] as? String ?: "",
        scheduledAt = map["scheduledAt"] as? String ?: "",
        title = map["title"] as? String ?: "Пора принять лекарство",
        body = map["body"] as? String ?: "",
        sound = map["sound"] as? Boolean ?: true,
        vibrate = map["vibrate"] as? Boolean ?: true,
        durationSeconds = ((map["durationSeconds"] as? Number)?.toInt() ?: DEFAULT_DURATION)
          .coerceIn(MIN_DURATION, MAX_DURATION),
        snoozeMinutes = (map["snoozeMinutes"] as? Number)?.toInt() ?: 15
      )
    }

    fun fromJson(json: JSONObject): Alarm? = runCatching {
      Alarm(
        id = json.getString("id"),
        at = json.getLong("at"),
        medicationId = json.optString("medicationId"),
        scheduledAt = json.optString("scheduledAt"),
        title = json.optString("title", "Пора принять лекарство"),
        body = json.optString("body"),
        sound = json.optBoolean("sound", true),
        vibrate = json.optBoolean("vibrate", true),
        durationSeconds = json.optInt("durationSeconds", DEFAULT_DURATION)
          .coerceIn(MIN_DURATION, MAX_DURATION),
        snoozeMinutes = json.optInt("snoozeMinutes", 15)
      )
    }.getOrNull()
  }
}
