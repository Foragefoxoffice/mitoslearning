package com.mitoslearning

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

import android.os.Bundle
import android.graphics.Color
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge

class MainActivity : ReactActivity() {

  override fun getMainComponentName(): String = "mitoslearning"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
    DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  override fun onCreate(savedInstanceState: Bundle?) {
    // White system bars with dark icons (YouTube-style), via the
    // non-deprecated androidx.activity edge-to-edge API — replaces the old
    // manual window.statusBarColor/navigationBarColor + WindowInsetsController
    // setup, which Play Console flags as deprecated on Android 15/SDK 35.
    // Must run before super.onCreate() (docs: before setContentView).
    val whiteBarStyle = SystemBarStyle.light(Color.WHITE, Color.WHITE)
    enableEdgeToEdge(statusBarStyle = whiteBarStyle, navigationBarStyle = whiteBarStyle)

    super.onCreate(null)
  }
}
