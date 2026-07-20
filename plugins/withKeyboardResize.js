const { withAndroidManifest } = require('@expo/config-plugins')

// This plugin fixes two critical issues:
//
// 1. usesCleartextTraffic=true: Android 9+ (API 28+) blocks all HTTP (non-HTTPS)
//    requests by default. The app talks to http://192.168.157.117:3000 (LAN),
//    so cleartext traffic MUST be enabled. Without this, every fetch() fails
//    silently and the chat appears broken.
//
// 2. windowSoftInputMode=adjustNothing: Lets the app handle the keyboard entirely
//    in JS via Keyboard events + Animated padding (see ChatScreen.tsx). This is
//    more reliable than adjustResize on RN 0.86, where the native resize can
//    conflict with SafeAreaView insets and KeyboardAvoidingView. With
//    adjustNothing, the window doesn't resize (no double-offset), and the
//    animated paddingBottom smoothly pushes the input bar above the keyboard.
function withKeyboardResize(config) {
  return withAndroidManifest(config, (config) => {
    const application = config.modResults.manifest.application[0]

    // 1. Force usesCleartextTraffic=true on the <application> element
    if (!application.$) application.$ = {}
    application.$['android:usesCleartextTraffic'] = 'true'

    // 2. Set windowSoftInputMode=adjustNothing on ALL activities.
    //    The keyboard is handled in JS (ChatScreen.tsx) via Keyboard events
    //    and Animated padding - this gives smooth, predictable behavior
    //    matching mainstream chat apps.
    if (application.activity) {
      const activities = Array.isArray(application.activity)
        ? application.activity
        : [application.activity]
      for (const act of activities) {
        if (!act.$) act.$ = {}
        act.$['android:windowSoftInputMode'] = 'adjustNothing'
      }
    }

    return config
  })
}

module.exports = withKeyboardResize
