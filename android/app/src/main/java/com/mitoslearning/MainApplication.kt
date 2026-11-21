package com.mitoslearning

import android.app.Application
import com.facebook.drawee.backends.pipeline.Fresco
import com.facebook.imagepipeline.core.DownsampleMode
import com.facebook.imagepipeline.core.ImagePipelineConfig
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeHost
import com.facebook.react.ReactPackage
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.load
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.facebook.react.defaults.DefaultReactNativeHost
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.soloader.SoLoader

class MainApplication : Application(), ReactApplication {

  override val reactNativeHost: ReactNativeHost =
      object : DefaultReactNativeHost(this) {
        override fun getPackages(): List<ReactPackage> =
            PackageList(this).packages.apply {
              // Packages that cannot be autolinked yet can be added manually here, for example:
              // add(MyReactNativePackage())
            }

        override fun getJSMainModuleName(): String = "index"

        override fun getUseDeveloperSupport(): Boolean = BuildConfig.DEBUG

        override val isNewArchEnabled: Boolean = BuildConfig.IS_NEW_ARCHITECTURE_ENABLED
        override val isHermesEnabled: Boolean = BuildConfig.IS_HERMES_ENABLED
      }

  // Must be null on the old architecture (newArchEnabled=false). RN 0.76.1's
  // HeadlessJsTaskService picks New Architecture whenever this is non-null —
  // so every FCM push that woke the app while it was closed (RNFirebase's
  // background handler runs as a headless task) booted a bridgeless runtime
  // with no old-arch native modules, crashing with "TurboModuleRegistry.
  // getEnforcing(...): 'PlatformConstants' could not be found" (SIGABRT in
  // libc++_shared.so in Play Console; ~97% of crashes, 6.6% crash rate on
  // 135/3.0). Fixed upstream in RN 0.76.5 (facebook/react-native#48124).
  override val reactHost: ReactHost?
    get() = if (BuildConfig.IS_NEW_ARCHITECTURE_ENABLED) getDefaultReactHost(applicationContext, reactNativeHost) else null

  override fun onCreate() {
    super.onCreate()

    // Downsample images to the size they're actually displayed at instead
    // of decoding full-resolution bitmaps into memory (Play Console flagged
    // this: question/hint images and other remote images were decoded at
    // full size). Must run before RN's own lazy Fresco init — Fresco.initialize
    // is a no-op if already initialized, so this wins as long as it's first.
    Fresco.initialize(this, ImagePipelineConfig.newBuilder(this).setDownsampleMode(DownsampleMode.ALWAYS).build())

    SoLoader.init(this, OpenSourceMergedSoMapping)
    if (BuildConfig.IS_NEW_ARCHITECTURE_ENABLED) {
      // If you opted-in for the New Architecture, we load the native entry point for this app.
      load()
    }
  }
}
