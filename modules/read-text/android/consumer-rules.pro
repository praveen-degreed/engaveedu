# ML Kit finds its parts by name when the app starts, so the release build must not remove how they are made.
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }
