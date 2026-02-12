package com.mitoslearning

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

import android.os.Bundle
import android.os.Build
import android.graphics.Color
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat

class MainActivity : ReactActivity() {

  override fun getMainComponentName(): String = "mitoslearning"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
    DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)

    // ✅ ENABLE edge-to-edge (SDK 35 requirement)
    WindowCompat.setDecorFitsSystemWindows(window, false)

    // ✅ FORCE white system bars
    window.apply {
      statusBarColor = Color.WHITE
      navigationBarColor = Color.WHITE

      // 🔥 THIS IS THE KEY FOR GESTURE MODE
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        isNavigationBarContrastEnforced = true
      }
    }

    // ✅ Dark icons (YouTube-style)
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller?.apply {
      isAppearanceLightStatusBars = true
      isAppearanceLightNavigationBars = true
    }
  }
}
