package com.delgado.family

import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONObject
import kotlin.concurrent.thread

/**
 * Teach the house the rooms, from the phone (you can't see the TV while walking around).
 * Stand in a room, tap Start, hold still 30 seconds. The phone tells the family script
 * "I was in the Kitchen from..to"; the TV looks back at what the listeners heard from this
 * phone during that time and saves it as the Kitchen. Then on to the next room.
 */
class RoomWalkActivity : Activity() {
    private val rooms = listOf("Living room", "Dining room", "Kitchen", "Basement", "Master bedroom")
    private val cBg = Color.parseColor("#141415")
    private val cText = Color.parseColor("#EDEDED")
    private val cMuted = Color.parseColor("#A1A1A6")
    private val cAccent = Color.parseColor("#5DD39E")
    private val cGood = Color.parseColor("#4CC38A")
    private val cBad = Color.parseColor("#E8A23A")

    private val ui = Handler(Looper.getMainLooper())
    private var step = 0
    private var busy = false
    private var closed = false
    private val learned = mutableMapOf<String, Boolean>()

    private lateinit var progress: TextView
    private lateinit var big: TextView
    private lateinit var count: TextView
    private lateinit var hint: TextView
    private lateinit var startBtn: Button
    private lateinit var skipBtn: Button

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        window.statusBarColor = cBg
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(cBg)
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(24), dp(40), dp(24), dp(24))
        }
        setContentView(col)
        col.addView(TextView(this).apply {
            text = "📍  TEACH THE HOUSE YOUR ROOMS"; textSize = 12f; setTextColor(cAccent); letterSpacing = 0.12f
            setTypeface(typeface, Typeface.BOLD)
        })
        progress = text(14f, cMuted); col.addView(progress, lp(10))
        big = text(30f, cText).apply { setTypeface(typeface, Typeface.BOLD); gravity = Gravity.CENTER }
        col.addView(big, lp(40))
        count = text(72f, cAccent).apply { setTypeface(typeface, Typeface.BOLD); gravity = Gravity.CENTER }
        col.addView(count, lp(16))
        hint = text(16f, cMuted).apply { gravity = Gravity.CENTER }
        col.addView(hint, lp(12))
        col.addView(View(this), LinearLayout.LayoutParams(-1, 0, 1f))
        startBtn = button(true) { start() }
        col.addView(startBtn, LinearLayout.LayoutParams(-1, dp(64)))
        skipBtn = button(false) { next() }
        col.addView(skipBtn, LinearLayout.LayoutParams(-1, dp(52)).apply { topMargin = dp(10) })
        show()
    }

    override fun onDestroy() { closed = true; ui.removeCallbacksAndMessages(null); super.onDestroy() }

    private fun show() {
        busy = false
        progress.text = rooms.mapIndexed { i, r ->
            (when (learned[r]) { true -> "✓ "; false -> "✗ "; else -> if (i == step) "▶ " else "" }) + r
        }.joinToString("   ")
        if (step >= rooms.size) {
            big.text = "All done ✓"
            count.text = ""
            hint.text = if (learned.values.count { it } >= 2) "The TV now knows your rooms. Check the 🧍 line on the alarm screen."
                        else "At least 2 rooms need to be learned. Tap Start over to try again."
            startBtn.text = "Start over"; startBtn.setOnClickListener { step = 0; learned.clear(); show() }
            skipBtn.text = "Close"; skipBtn.setOnClickListener { finish() }
            return
        }
        val room = rooms[step]
        big.text = "Go to the $room"
        count.text = ""
        hint.text = when {
            !Prefs.roomTracking(this) -> "⚠️ Turn on \"Let the house know which room I'm in\" in Settings first."
            else -> "Stand in the middle of the room with your phone, then tap Start and hold still for 30 seconds."
        }
        startBtn.text = "▶  Start — I'm in the $room"; startBtn.isEnabled = Prefs.roomTracking(this)
        startBtn.setOnClickListener { start() }
        skipBtn.text = "Skip this room"; skipBtn.setOnClickListener { next() }
    }

    private fun next() { if (!busy) { step++; show() } }

    private fun start() {
        if (busy || step >= rooms.size) return
        busy = true
        val room = rooms[step]
        startBtn.isEnabled = false; skipBtn.isEnabled = false
        big.text = "Hold still in the $room"
        hint.text = "Keep the phone with you like you normally would."
        val from = System.currentTimeMillis()
        val secs = 30
        fun tick(left: Int) {
            if (closed) return
            if (left > 0) { count.text = left.toString(); ui.postDelayed({ tick(left - 1) }, 1000); return }
            count.text = "…"
            send(room, from, System.currentTimeMillis())
        }
        tick(secs)
    }

    private fun send(room: String, from: Long, to: Long) {
        big.text = "Saving the $room…"
        hint.text = "Waiting for the TV to learn it (about 10–20 seconds)."
        thread {
            val r = Api.post(this, JSONObject().put("action", "alarm").put("op", "roomcal")
                .put("who", Prefs.owner(this)).put("room", room).put("from", from).put("to", to))
            val id = r?.optString("id") ?: ""
            if (r?.optBoolean("ok") != true || id.isEmpty()) {
                ui.post { fail(room, r?.optString("message")?.ifEmpty { null } ?: "Couldn't reach the family server (${Api.lastError})") }
                return@thread
            }
            // Ask until the TV says it learned it (it checks in every few seconds while this screen is open)
            val until = System.currentTimeMillis() + 75_000
            while (!closed && System.currentTimeMillis() < until) {
                Thread.sleep(3000)
                val st = Api.post(this, JSONObject().put("action", "alarm").put("op", "roomcalstatus")) ?: continue
                val d = st.optJSONObject("done")?.optJSONObject(id) ?: continue
                ui.post {
                    if (d.optBoolean("ok")) done(room, d.optInt("n")) else fail(room, "The house didn't hear this phone (" + d.optString("why") + ").")
                }
                return@thread
            }
            ui.post { fail(room, "The TV didn't answer. Is it on, with My TV Home 1.08 or newer?") }
        }
    }

    private fun done(room: String, n: Int) {
        if (closed) return
        learned[room] = true
        count.text = "✓"; count.setTextColor(cGood)
        big.text = "$room learned"
        hint.text = "Heard by $n listener" + (if (n == 1) "" else "s") + "."
        ui.postDelayed({ count.setTextColor(cAccent); step++; show() }, 2500)
    }

    private fun fail(room: String, why: String) {
        if (closed) return
        learned[room] = false
        busy = false
        count.text = "✗"; count.setTextColor(cBad)
        big.text = "$room not learned"
        hint.text = why
        startBtn.text = "↻  Try the $room again"; startBtn.isEnabled = true
        startBtn.setOnClickListener { count.setTextColor(cAccent); start() }
        skipBtn.text = "Skip this room"; skipBtn.isEnabled = true
        skipBtn.setOnClickListener { count.setTextColor(cAccent); next() }
    }

    private fun text(size: Float, color: Int) = TextView(this).apply { textSize = size; setTextColor(color) }
    private fun lp(top: Int) = LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(top) }
    private fun button(primary: Boolean, onClick: () -> Unit) = Button(this).apply {
        isAllCaps = false; textSize = 16f; gravity = Gravity.CENTER
        setTextColor(if (primary) cBg else cAccent)
        background = GradientDrawable().apply {
            cornerRadius = dp(12).toFloat()
            if (primary) setColor(cAccent) else { setColor(Color.TRANSPARENT); setStroke(dp(1), Color.parseColor("#995DD39E")) }
        }
        setOnClickListener { onClick() }
    }
}
