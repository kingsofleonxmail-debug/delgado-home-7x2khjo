package com.delgado.family

import android.app.Activity
import android.os.Bundle
import android.widget.Toast
import org.json.JSONObject
import kotlin.concurrent.thread

/**
 * The alarm's NFC stickers. Each sticker holds a link only this app opens:
 *   delgado://tag/couch     — a countdown is running: 2 minutes to type the PIN on Pablo (never disarms by itself)
 *   delgado://tag/basement  — arms the basement door only
 * A stranger's phone tapping a sticker does nothing, because it doesn't have this app or the family code.
 */
class TagActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val tag = intent?.data?.lastPathSegment?.lowercase() ?: ""
        if (tag != "couch" && tag != "basement") { finish(); return }
        Toast.makeText(this, "Telling the alarm…", Toast.LENGTH_SHORT).show()
        val app = applicationContext
        thread {
            val res = Api.post(app, JSONObject().put("action", "alarm").put("op", "tag").put("tag", tag).put("who", Prefs.owner(app)))
            val msg = when {
                res == null -> "Couldn't reach the alarm: ${Api.lastError}"
                else -> res.optString("message", if (res.optBoolean("ok")) "Done" else "Didn't work")
            }
            runOnUiThread { Toast.makeText(app, msg, Toast.LENGTH_LONG).show(); finish() }
        }
    }
}
