# Importing Pinehearth Plow into Android Studio

## 1. Refresh the Web Assets (Optional if Already Built)
From the root project directory, run:
```bash
npm run build:android
```
This compiles the TypeScript/React/Canvas2D game (`vite build`) and copies the output into `android/app/src/main/assets/www/`.

## 2. Open in Android Studio
1. Launch **Android Studio** (Ladybug / Meerkat or newer recommended).
2. Choose **File -> Open...** and select the `android/` folder inside this project.
3. Wait for **Gradle Sync** to finish downloading the Android Gradle Plugin and AndroidX dependencies.
4. Select an Android Emulator (API 24+) or physical device and click **Run (`app`)**.

## Project Structure
- `android/settings.gradle.kts` — Root project configuration (`PinehearthPlow`)
- `android/build.gradle.kts` — AGP 8.7.3 & Kotlin 2.0.21 setup
- `android/app/build.gradle.kts` — App configuration (`com.pinehearth.plow`, `minSdk = 24`, `targetSdk = 35`)
- `android/app/src/main/AndroidManifest.xml` — Hardware-accelerated activity & orientation handling
- `android/app/src/main/java/com/pinehearth/plow/MainActivity.kt` — Immersive `WebView` + `WebViewAssetLoader` serving `assets/www/index.html` with `domStorageEnabled = true` for persistent cross-shift quest progress
- `android/app/src/main/assets/www/` — Bundled game build (`index.html` + JS/CSS chunks)
