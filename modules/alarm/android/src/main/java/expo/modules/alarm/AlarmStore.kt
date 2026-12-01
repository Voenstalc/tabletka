package expo.modules.alarm

import android.content.Context
import org.json.JSONArray

/**
 * Список запланированных сигналов хранится в SharedPreferences, чтобы
 * восстанавливать их после перезагрузки телефона без запуска JS.
 */
object AlarmStore {
  private const val PREFS = "tabletka_alarms"
  private const val KEY = "alarms"
  private val lock = Any()

  fun all(context: Context): List<Alarm> = synchronized(lock) { read(context) }

  fun get(context: Context, id: String): Alarm? = all(context).firstOrNull { it.id == id }

  fun put(context: Context, alarm: Alarm) {
    synchronized(lock) {
      val list = read(context).filterNot { it.id == alarm.id } + alarm
      write(context, list)
    }
  }

  fun remove(context: Context, id: String) {
    synchronized(lock) {
      write(context, read(context).filterNot { it.id == id })
    }
  }

  fun clear(context: Context) {
    synchronized(lock) {
      write(context, emptyList())
    }
  }

  fun prune(context: Context, now: Long) {
    synchronized(lock) {
      write(context, read(context).filter { it.at > now })
    }
  }

  private fun read(context: Context): List<Alarm> {
    val raw = prefs(context).getString(KEY, null) ?: return emptyList()
    return runCatching {
      val array = JSONArray(raw)
      (0 until array.length()).mapNotNull { index ->
        Alarm.fromJson(array.getJSONObject(index))
      }
    }.getOrDefault(emptyList())
  }

  private fun write(context: Context, alarms: List<Alarm>) {
    val array = JSONArray()
    alarms.forEach { array.put(it.toJson()) }
    prefs(context).edit().putString(KEY, array.toString()).apply()
  }

  private fun prefs(context: Context) =
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
