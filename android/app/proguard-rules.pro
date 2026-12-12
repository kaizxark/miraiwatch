-keep class app.vercel.miraiwatch.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
