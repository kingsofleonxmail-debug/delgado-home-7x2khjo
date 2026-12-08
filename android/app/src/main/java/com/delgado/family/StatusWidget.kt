package com.delgado.family

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import kotlin.concurrent.thread

/**
 * Home status + split-flap clock (4 × 3, Dec 2026): a ticking flip-style clock (TextClock, in the layout), then one line that says "All 8 good" or names the problem, then the house
 * (TV, Pablo, alerts, lights) on the left and the cameras with battery on the right. Same data and colors
 * as the dashboard's Home status card. Tap opens the app.
 */
class StatusWidget : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val pending = goAsync()
        thread { try { refreshNow(context) } finally { pending.finish() } }
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == ACTION_REFRESH) {
            val pending = goAsync()
            thread { try { refreshNow(context) } finally { pending.finish() } }
            return
        }
        super.onReceive(context, intent)
    }

    private class Item(val name: String, val value: String, val level: Int)   // 0 good, 1 off, 2 warn, 3 bad

    companion object {
        const val ACTION_REFRESH = "com.delgado.family.STATUS_REFRESH"
        private const val GREEN = 0xFF5DD39E.toInt()
        private const val GREY = 0xFF85858B.toInt()
        private const val AMBER = 0xFFE8A23A.toInt()
        private const val RED = 0xFFE5484D.toInt()
        private val DOTS = intArrayOf(R.id.s_d0, R.id.s_d1, R.id.s_d2, R.id.s_d3, R.id.s_d4, R.id.s_d5, R.id.s_d6, R.id.s_d7)
        private val NAMES = intArrayOf(R.id.s_n0, R.id.s_n1, R.id.s_n2, R.id.s_n3, R.id.s_n4, R.id.s_n5, R.id.s_n6, R.id.s_n7)
        private val VALUES = intArrayOf(R.id.s_v0, R.id.s_v1, R.id.s_v2, R.id.s_v3, R.id.s_v4, R.id.s_v5, R.id.s_v6, R.id.s_v7)
        private val ROWS = intArrayOf(R.id.s_i0, R.id.s_i1, R.id.s_i2, R.id.s_i3, R.id.s_i4, R.id.s_i5, R.id.s_i6, R.id.s_i7)

        private fun ids(ctx: Context): IntArray =
            AppWidgetManager.getInstance(ctx).getAppWidgetIds(ComponentName(ctx, StatusWidget::class.java))

        /** Fetch the house status and redraw. Blocking: call from a background thread. */
        fun refreshNow(ctx: Context) {
            val app = ctx.applicationContext
            if (ids(app).isEmpty()) return
            val d = if (Prefs.key(app).isEmpty()) null else Api.post(app, JSONObject().put("action", "house").put("op", "status"))
            loadWeather(app)
            draw(app, d)
        }

        // ---- Weather: Open-Meteo (free, no key), same source and spot as the dashboard ----
        private const val WX_URL = "https://api.open-meteo.com/v1/forecast?latitude=41.3259&longitude=-75.7894" +
            "&current=temperature_2m,weather_code,is_day,wind_speed_10m&wind_speed_unit=mph&daily=temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&timezone=auto&forecast_days=1"

        /** Fetch and cache the weather; keeps the last good one if offline. Blocking. */
        private fun loadWeather(ctx: Context) {
            try {
                val c = java.net.URL(WX_URL).openConnection() as java.net.HttpURLConnection
                c.connectTimeout = 10000; c.readTimeout = 15000
                if (c.responseCode == 200) {
                    val body = c.inputStream.bufferedReader().use { it.readText() }
                    ctx.getSharedPreferences("widget_wx", Context.MODE_PRIVATE).edit().putString("json", body).putLong("at", System.currentTimeMillis()).apply()
                }
                c.disconnect()
            } catch (_: Exception) {}
        }

        private fun wxText(code: Int) = when (code) {
            0 -> "Clear"; 1 -> "Mostly clear"; 2 -> "Partly cloudy"; 3 -> "Cloudy"
            45, 48 -> "Fog"; 51, 53, 55, 56, 57 -> "Drizzle"
            61, 63, 66 -> "Rain"; 65, 67 -> "Heavy rain"; 80, 81, 82 -> "Showers"
            71, 73, 77 -> "Snow"; 75 -> "Heavy snow"; 85, 86 -> "Snow showers"
            95, 96, 99 -> "Thunderstorms"; else -> ""
        }

        private fun drawWeather(ctx: Context, v: RemoteViews) {
            val p = ctx.getSharedPreferences("widget_wx", Context.MODE_PRIVATE)
            val json = p.getString("json", null)
            if (json == null || System.currentTimeMillis() - p.getLong("at", 0) > 6 * 3600_000L) { v.setViewVisibility(R.id.s_wx, View.GONE); showScene(ctx, v, null); return }
            try {
                val w = JSONObject(json)
                val cur = w.getJSONObject("current")
                val daily = w.getJSONObject("daily")
                v.setTextViewText(R.id.s_wx_temp, "${Math.round(cur.getDouble("temperature_2m"))}°")
                v.setTextViewText(R.id.s_wx_desc, wxText(cur.optInt("weather_code", -1)).ifEmpty { "Pittston" })
                v.setTextViewText(R.id.s_wx_hilo, "H ${Math.round(daily.getJSONArray("temperature_2m_max").getDouble(0))}°  ·  L ${Math.round(daily.getJSONArray("temperature_2m_min").getDouble(0))}°")
                v.setViewVisibility(R.id.s_wx, View.VISIBLE)
                showScene(ctx, v, sceneFor(cur.optInt("weather_code", -1), cur.optInt("is_day", 1) == 1, cur.optDouble("wind_speed_10m", 0.0)))
            } catch (_: Exception) { v.setViewVisibility(R.id.s_wx, View.GONE); showScene(ctx, v, null) }
        }

        // ---- Weather scene behind the clock ----
        // Daytime (d_) and night (n_) versions of each weather. Settings can pin one to preview it.
        val WEATHERS = listOf("clear", "partly", "clouds", "fog", "rain", "storm", "snow", "windy")
        val LOOKS = listOf("auto") + WEATHERS.map { "d_$it" } + WEATHERS.map { "n_$it" }
        private val SCENES = mapOf(
            "d_clear" to R.id.wx_d_clear, "d_partly" to R.id.wx_d_partly, "d_clouds" to R.id.wx_d_clouds, "d_fog" to R.id.wx_d_fog,
            "d_rain" to R.id.wx_d_rain, "d_storm" to R.id.wx_d_storm, "d_snow" to R.id.wx_d_snow, "d_windy" to R.id.wx_d_windy,
            "n_clear" to R.id.wx_n_clear, "n_partly" to R.id.wx_n_partly, "n_clouds" to R.id.wx_n_clouds, "n_fog" to R.id.wx_n_fog,
            "n_rain" to R.id.wx_n_rain, "n_storm" to R.id.wx_n_storm, "n_snow" to R.id.wx_n_snow, "n_windy" to R.id.wx_n_windy)

        /** Which scene the weather calls for: wind over 20 mph shows "windy" when it isn't raining, snowing or foggy. */
        private fun sceneFor(code: Int, day: Boolean, windMph: Double): String? {
            val w = when (code) {
                0, 1 -> "clear"
                2 -> "partly"
                3 -> "clouds"
                45, 48 -> "fog"
                51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82 -> "rain"
                71, 73, 75, 77, 85, 86 -> "snow"
                95, 96, 99 -> "storm"
                else -> return null
            }
            val shown = if (windMph >= 20 && w in setOf("clear", "partly", "clouds")) "windy" else w
            return (if (day) "d_" else "n_") + shown
        }

        /** Settings can pin a look (to preview each one); "auto" follows the real weather. */
        fun look(ctx: Context) = ctx.getSharedPreferences("widget_wx", Context.MODE_PRIVATE).getString("look", "auto") ?: "auto"
        fun setLook(ctx: Context, l: String) = ctx.getSharedPreferences("widget_wx", Context.MODE_PRIVATE).edit().putString("look", l).apply()

        private fun showScene(ctx: Context, v: RemoteViews, auto: String?) {
            val l = look(ctx)
            val pick = if (l == "auto" || l !in SCENES) auto else l     // an old pinned look from before the redesign counts as Auto
            for ((name, id) in SCENES) v.setViewVisibility(id, if (name == pick) View.VISIBLE else View.GONE)
        }

        private fun color(level: Int) = when (level) { 0 -> GREEN; 2 -> AMBER; 3 -> RED; else -> GREY }

        private fun ago(ms: Long): String {
            val m = ms / 60000
            return when { m < 1 -> "just now"; m < 60 -> "$m min ago"; m < 1440 -> "${m / 60} h ago"; else -> "${m / 1440} d ago" }
        }

        private const val TIEMPO = "com.delgado.tiempo"

        fun draw(ctx: Context, d: JSONObject?) {
            val v = RemoteViews(ctx.packageName, R.layout.widget_status)
            val immutable = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            v.setOnClickPendingIntent(R.id.s_root, PendingIntent.getActivity(ctx, 11, Intent(ctx, MainActivity::class.java), immutable))
            // The clock opens Tiempo when it's installed (otherwise this app, like the rest of the widget)
            val tiempo = ctx.packageManager.getLaunchIntentForPackage(TIEMPO)?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            v.setOnClickPendingIntent(R.id.s_clock, PendingIntent.getActivity(ctx, 12, tiempo ?: Intent(ctx, MainActivity::class.java), immutable))
            drawWeather(ctx, v)

            if (d == null) {
                v.setInt(R.id.s_dot, "setColorFilter", GREY)
                v.setTextViewText(R.id.s_head, "Home status")
                v.setTextColor(R.id.s_head, 0xFFEDEDED.toInt())
                v.setTextViewText(R.id.s_sub, if (Prefs.key(ctx).isEmpty()) "Open the app and enter the family code" else "Can't reach the family server")
                v.setTextViewText(R.id.s_age, "")
                for (i in 0 until 8) v.setViewVisibility(ROWS[i], View.INVISIBLE)
                AppWidgetManager.getInstance(ctx).updateAppWidget(ids(ctx), v)
                return
            }

            val now = d.optLong("now", System.currentTimeMillis())
            val tv = d.optJSONObject("tv")
            val tvAt = tv?.optLong("at") ?: 0L
            val tvOk = tv != null && now - tvAt < 3 * 60000
            val house = mutableListOf<Item>()
            house.add(Item("TV", if (tv == null) "not reporting" else if (tvOk) "online" else "seen " + ago(now - tvAt), if (tvOk) 0 else 3))
            val p = tv?.optString("pablo") ?: ""
            house.add(Item("Pablo", if (p == "ok") "ready" else if (p == "not set up") "not set up" else "PC off", if (p == "ok" && tvOk) 0 else 3))
            val cam = d.optJSONObject("cam") ?: JSONObject()
            val alertsOn = cam.optBoolean("on")
            house.add(Item("Alerts", if (alertsOn) "on" else cam.optString("label", "off").replace("Muted until", "muted till").lowercase(), if (alertsOn) 0 else 2))
            val lights = d.optJSONObject("lights") ?: JSONObject()
            val lOn: Boolean? = if (lights.has("on") && !lights.isNull("on")) lights.optBoolean("on") else null
            house.add(Item("Lights", when (lOn) { true -> "on"; false -> "off"; else -> "?" }, if (lOn == true) 0 else 1))

            val cams = mutableListOf<Item>()
            val list = tv?.optJSONArray("cams")
            if (list != null) for (i in 0 until minOf(4, list.length())) {
                val c = list.getJSONObject(i)
                val name = c.optString("name").replace(" Cam", " cam")
                val online = c.optBoolean("online")
                val bat = c.optInt("bat", -1)
                cams.add(Item(name, if (!online) "offline" else if (bat >= 0) "$bat%" else "online", if (!online) 3 else if (bat in 0..19) 2 else 0))
            }

            val all = house + cams
            for (i in 0 until 8) {
                val item = if (i < 4) house.getOrNull(i) else cams.getOrNull(i - 4)
                if (item == null) { v.setViewVisibility(ROWS[i], View.INVISIBLE); continue }
                v.setViewVisibility(ROWS[i], View.VISIBLE)
                v.setInt(DOTS[i], "setColorFilter", color(item.level))
                v.setTextViewText(NAMES[i], item.name)
                v.setTextViewText(VALUES[i], item.value)
            }

            // The top line: the worst problem, or "All N good"
            val bad = all.filter { it.level == 3 }
            val warn = all.filter { it.level == 2 }
            val good = all.count { it.level == 0 || it.level == 1 }
            val head: String
            val sub: String
            val dot: Int
            if (bad.isNotEmpty()) {
                val b = bad[0]
                head = if (bad.size > 1) "${bad.size} problems: ${b.name}, ${bad[1].name}" else "${b.name} ${if (b.value == "PC off") "PC off" else if (b.value.startsWith("seen")) "offline" else b.value}"
                sub = (if (b.value.startsWith("seen")) "Last ${b.value} · " else "") + "$good others good"
                dot = RED
            } else if (warn.isNotEmpty()) {
                val w = warn[0]
                head = if (w.name == "Alerts") "Alerts ${w.value}" else "${w.name} battery ${w.value}"
                sub = "$good others good"
                dot = AMBER
            } else {
                head = "All ${all.size} good"
                val low = cams.filter { it.value.endsWith("%") }.minByOrNull { it.value.removeSuffix("%").toIntOrNull() ?: 100 }
                sub = listOfNotNull(if (lOn == false) "Lights off" else null,
                    low?.let { "lowest ${it.name.removeSuffix(" cam")} ${it.value}" }).joinToString(" · ").ifEmpty { "Everything is online" }
                dot = GREEN
            }
            v.setInt(R.id.s_dot, "setColorFilter", dot)
            v.setTextViewText(R.id.s_head, head)
            v.setTextColor(R.id.s_head, if (dot == GREEN) 0xFF6EE7B7.toInt() else 0xFFEDEDED.toInt())
            v.setTextViewText(R.id.s_sub, sub)
            v.setTextViewText(R.id.s_age, if (tv == null) "" else ago(now - tvAt))
            v.setInt(R.id.s_edge, "setBackgroundResource", if (bad.isNotEmpty()) R.drawable.status_edge_alert else R.drawable.status_edge)
            AppWidgetManager.getInstance(ctx).updateAppWidget(ids(ctx), v)
        }
    }
}
