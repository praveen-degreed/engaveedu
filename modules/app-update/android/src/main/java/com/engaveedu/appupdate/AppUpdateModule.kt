package com.engaveedu.appupdate

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.ContextCompat
import androidx.core.content.IntentCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.security.MessageDigest

/** Replaces this app with a newer version of itself. */
class AppUpdateModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AppUpdate")

    Function("canInstall") {
      Build.VERSION.SDK_INT < Build.VERSION_CODES.O || context.packageManager.canRequestPackageInstalls()
    }

    Function("openInstallSetting") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startActivity(
          Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      }
    }

    AsyncFunction("install") { uri: String, sha256: String, promise: Promise ->
      install(File(Uri.parse(uri).path!!), sha256, promise)
    }
  }

  private fun install(file: File, sha256: String, promise: Promise) {
    val installer = context.packageManager.packageInstaller
    // One that was left open, for example because the person switched to another app.
    installer.mySessions.forEach { runCatching { installer.abandonSession(it.sessionId) } }
    val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
      setAppPackageName(context.packageName)
      setSize(file.length())
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
      }
    }
    val id = installer.createSession(params)
    try {
      installer.openSession(id).use { session ->
        // The bytes that are checked are the bytes that are installed.
        if (copy(file, session) != sha256.lowercase()) {
          throw CodedException("ERR_UPDATE_FILE", "The downloaded file is damaged.", null)
        }
        session.commit(listen(id, promise).intentSender)
      }
    } catch (e: Exception) {
      runCatching { installer.abandonSession(id) }
      throw e
    }
  }

  private fun copy(file: File, session: PackageInstaller.Session): String {
    val digest = MessageDigest.getInstance("SHA-256")
    session.openWrite("app", 0, file.length()).use { out ->
      file.inputStream().use { input ->
        val part = ByteArray(1 shl 16)
        while (true) {
          val n = input.read(part)
          if (n < 0) break
          digest.update(part, 0, n)
          out.write(part, 0, n)
        }
      }
      session.fsync(out)
    }
    return digest.digest().joinToString("") { "%02x".format(it) }
  }

  /** Android answers with a message: first maybe "ask the person", then how it ended. */
  private fun listen(id: Int, promise: Promise): PendingIntent {
    val app = context.applicationContext
    val action = "${app.packageName}.UPDATE_$id"
    val receiver = object : BroadcastReceiver() {
      override fun onReceive(c: Context, answer: Intent) {
        val status = answer.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
          val ask = IntentCompat.getParcelableExtra(answer, Intent.EXTRA_INTENT, Intent::class.java) ?: return
          runCatching { app.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
          return
        }
        app.unregisterReceiver(this)
        when (status) {
          PackageInstaller.STATUS_SUCCESS -> promise.resolve(true)
          PackageInstaller.STATUS_FAILURE_ABORTED -> promise.resolve(false)
          else -> promise.reject(CodedException("ERR_UPDATE_$status", answer.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE), null))
        }
      }
    }
    ContextCompat.registerReceiver(app, receiver, IntentFilter(action), ContextCompat.RECEIVER_NOT_EXPORTED)
    // Android adds its answer to this message, so it must be changeable. It can only reach this app.
    val changeable = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
    return PendingIntent.getBroadcast(
      app, id, Intent(action).setPackage(app.packageName), PendingIntent.FLAG_UPDATE_CURRENT or changeable
    )
  }
}
