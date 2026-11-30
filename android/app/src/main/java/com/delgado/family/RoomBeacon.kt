package com.delgado.family

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.bluetooth.BluetoothManager
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

/**
 * Room tracking at home: this phone sends a tiny Bluetooth "I'm Dad" (or Mom) signal about once a
 * second. The listeners in the house (the Shelly plugs, the dining room dongle and the kitchen ESP32)
 * hear it, and the TV works out which room is loudest.
 *
 * The signal is manufacturer data 0xFFFF + "DLG" + a person number (1 Dad, 2 Mom, 3 Julien, 4 Vinny).
 * It carries no location and nothing else; it can't be connected to.
 */
class RoomBeaconService : Service() {
    companion object {
        private const val CHANNEL = "room-tracking"
        private const val NOTE_ID = 42
        const val COMPANY = 0xFFFF

        fun personNumber(who: String): Int = when (who) { "Dad" -> 1; "Mom" -> 2; "Julien" -> 3; "Vinny" -> 4; else -> 0 }

        fun hasPermission(ctx: Context): Boolean =
            Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
                ctx.checkSelfPermission(Manifest.permission.BLUETOOTH_ADVERTISE) == PackageManager.PERMISSION_GRANTED

        fun start(ctx: Context) {
            if (!Prefs.roomTracking(ctx) || !hasPermission(ctx)) return
            try { ctx.applicationContext.startForegroundService(Intent(ctx, RoomBeaconService::class.java)) } catch (_: Exception) { }
        }

        fun stop(ctx: Context) { ctx.stopService(Intent(ctx, RoomBeaconService::class.java)) }

        /** Last result, for the Settings screen. */
        @Volatile var status: String = "off"
    }

    private var callback: AdvertiseCallback? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        goForeground()
        startAdvertising()
        return START_STICKY
    }

    override fun onDestroy() {
        stopAdvertising()
        status = "off"
        super.onDestroy()
    }

    private fun goForeground() {
        val nm = getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CHANNEL) == null) {
            nm.createNotificationChannel(NotificationChannel(CHANNEL, "Room tracking at home", NotificationManager.IMPORTANCE_MIN).apply {
                description = "Lets the house know which room this phone is in"
                setShowBadge(false)
            })
        }
        val open = PendingIntent.getActivity(this, 0, Intent(this, SettingsActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val note = Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.stat_sys_data_bluetooth)
            .setContentTitle("Room tracking is on")
            .setContentText("The house can tell which room you're in")
            .setContentIntent(open)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .build()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTE_ID, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
        } else {
            startForeground(NOTE_ID, note)
        }
    }

    @SuppressLint("MissingPermission")
    private fun startAdvertising() {
        if (callback != null) return
        if (!hasPermission(this)) { status = "Bluetooth permission needed"; stopSelf(); return }
        val adapter = getSystemService(BluetoothManager::class.java)?.adapter
        val adv = adapter?.bluetoothLeAdvertiser
        if (adapter == null || !adapter.isEnabled || adv == null) { status = "Turn Bluetooth on"; return }
        val person = personNumber(Prefs.owner(this))
        val settings = AdvertiseSettings.Builder()
            .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_POWER)   // about once a second, easy on the battery
            .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_MEDIUM)
            .setConnectable(false)
            .setTimeout(0)
            .build()
        val data = AdvertiseData.Builder()
            .setIncludeDeviceName(false)
            .setIncludeTxPowerLevel(false)
            .addManufacturerData(COMPANY, byteArrayOf('D'.code.toByte(), 'L'.code.toByte(), 'G'.code.toByte(), person.toByte()))
            .build()
        val cb = object : AdvertiseCallback() {
            override fun onStartSuccess(settingsInEffect: AdvertiseSettings?) { status = "on — broadcasting as ${Prefs.owner(this@RoomBeaconService)}" }
            override fun onStartFailure(errorCode: Int) { status = "couldn't start (error $errorCode)"; callback = null }
        }
        callback = cb
        try { adv.startAdvertising(settings, data, cb) } catch (e: Exception) { status = "couldn't start: ${e.message}"; callback = null }
    }

    @SuppressLint("MissingPermission")
    private fun stopAdvertising() {
        val cb = callback ?: return
        callback = null
        try { getSystemService(BluetoothManager::class.java)?.adapter?.bluetoothLeAdvertiser?.stopAdvertising(cb) } catch (_: Exception) { }
    }
}
