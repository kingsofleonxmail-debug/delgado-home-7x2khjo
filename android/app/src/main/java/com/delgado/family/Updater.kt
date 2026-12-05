package com.delgado.family

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.provider.Settings
import java.net.HttpURLConnection
import java.net.URL

/**
 * In-app updates (Dec 2026). Every main-branch build publishes DelgadoFamily.apk plus version.txt (the build
 * number) to the "app-latest" GitHub release. The app compares that number with its own versionCode and, when
 * newer, downloads the APK straight into Android's installer. Android still shows its own "Update?" screen;
 * the first time it also asks to allow installs from this app.
 */
object Updater {
    private const val BASE = "https://github.com/kingsofleonxmail-debug/delgado-home-7x2khjo/releases/download/app-latest/"
    private const val ACTION_DONE = "com.delgado.family.UPDATE_DONE"

    fun currentBuild(ctx: Context): Long {
        val info = ctx.packageManager.getPackageInfo(ctx.packageName, 0)
        return if (Build.VERSION.SDK_INT >= 28) info.longVersionCode else @Suppress("DEPRECATION") info.versionCode.toLong()
    }

    /** The newest published build number, or null if it can't be checked. Blocking. */
    fun latestBuild(): Long? = try {
        val c = open(BASE + "version.txt")
        c.inputStream.bufferedReader().use { it.readText().trim().toLongOrNull() }.also { c.disconnect() }
    } catch (e: Exception) { null }

    private fun open(url: String): HttpURLConnection {
        var u = URL(url)
        repeat(5) {   // GitHub release files redirect to a storage host
            val c = u.openConnection() as HttpURLConnection
            c.connectTimeout = 15000; c.readTimeout = 30000
            c.instanceFollowRedirects = false
            c.setRequestProperty("Cache-Control", "no-cache")
            val code = c.responseCode
            if (code in 300..399) { u = URL(u, c.getHeaderField("Location")); c.disconnect() } else return c
        }
        throw IllegalStateException("too many redirects")
    }

    fun canInstall(ctx: Context) = Build.VERSION.SDK_INT < 26 || ctx.packageManager.canRequestPackageInstalls()

    /** Opens Android's "Install unknown apps" switch for this app. */
    fun askInstallPermission(a: Activity) {
        a.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.packageName)))
    }

    /** Downloads the APK into the installer. progress(0..100); returns an error message or null. Blocking. */
    fun install(ctx: Context, progress: (Int) -> Unit): String? {
        val app = ctx.applicationContext
        val installer = app.packageManager.packageInstaller
        var sessionId = -1
        return try {
            val c = open(BASE + "DelgadoFamily.apk")
            if (c.responseCode != 200) return "Download failed (${c.responseCode})."
            val total = c.contentLengthLong
            val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
            params.setAppPackageName(app.packageName)
            if (total > 0) params.setSize(total)
            sessionId = installer.createSession(params)
            installer.openSession(sessionId).use { s ->
                s.openWrite("app.apk", 0, total).use { out ->
                    c.inputStream.use { inp ->
                        val buf = ByteArray(64 * 1024)
                        var done = 0L; var last = -1
                        while (true) {
                            val n = inp.read(buf); if (n < 0) break
                            out.write(buf, 0, n); done += n
                            if (total > 0) { val p = (done * 100 / total).toInt(); if (p != last) { last = p; progress(p) } }
                        }
                    }
                    s.fsync(out)
                }
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
                val pi = PendingIntent.getBroadcast(app, 77, Intent(app, UpdateReceiver::class.java).setAction(ACTION_DONE), flags)
                s.commit(pi.intentSender)
            }
            c.disconnect()
            null
        } catch (e: Exception) {
            if (sessionId >= 0) try { installer.abandonSession(sessionId) } catch (_: Exception) {}
            "Update failed: ${e.message ?: "no connection"}"
        }
    }
}

/** Android reports back here; when it needs the user's OK it hands us its "Update?" screen to show. */
class UpdateReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        if (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, -999) == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            @Suppress("DEPRECATION")
            val confirm = (if (Build.VERSION.SDK_INT >= 33) intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
                           else intent.getParcelableExtra(Intent.EXTRA_INTENT)) ?: return
            confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            ctx.startActivity(confirm)
        }
    }
}
