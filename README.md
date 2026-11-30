# Pinehearth Plow

A cozy isometric RPG snow-plowing game built with React, TypeScript, HTML5 Canvas2D, and procedural Web Audio synth sound effects.

## Features

- **Isometric Snow-Plowing Gameplay**: Clear snowed-in alpine lanes, cobblestone plazas, and villager doorsteps before dusk across three unlockable districts (**Maple Lane**, **Lantern Square**, and **Summit Ridge**).
- **Combo Multipliers & Salt Burst**: Chain consecutive snow clearing to build combo multipliers, collect frost crystals and hot cocoa pickups, and trigger **Salt Burst** to blast heavy drifts.
- **Equipment Workshop**: Spend earned gold to upgrade plow blade power, engine speed, salt burst radius, combo fuse duration, and coin rewards.
- **Persistent Village Quest Log**: Track 12 villager porch requests and 4 multi-shift milestones (*Winter Lifeline*, *Warm Doorsteps*, *Drift Rhythms*, *Seasoned Snowmarshal*) with `All`, `Active`, and `Completed` filters saved automatically across shifts.
- **Painterly Canvas2D Visuals**: Pre-baked isometric textures featuring rounded wind-sculpted snowdrifts, cobblestone pavers, log cabins with glowing windows and icicles, and snow-capped pines.
- **Procedural Synth Audio**: Real-time Web Audio API snow crunch, combo chimes, engine hum, and milestone fanfare with no external audio files required.
- **Android Studio Ready**: Includes an `android/` Gradle Kotlin project serving the bundled game via `WebViewAssetLoader` with persistent local storage.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / Arrow Keys / Touch Pad | Drive & plow snow |
| `Space` | Trigger Salt Burst |
| `Q` | Open / close Village Quest Log |
| `U` | Open / close Upgrades Workshop |
| `M` | Mute / unmute synth audio |
| `Esc` / `P` | Pause / resume shift |

## Tech Stack

- **Web**: React 19, TypeScript, Vite, Tailwind CSS v4, HTML5 Canvas2D, Web Audio API
- **Android**: Kotlin, AndroidX AppCompat, `androidx.webkit` (`WebViewAssetLoader`), Gradle KTS

## Android Notes

- **Minimum Compatibility**: Supports Android 7.0 (`API 24 if using Android Studio`) and above.
- **Offline Ready**: All web assets are bundled inside `android/app/src/main/assets/www/` and served via `WebViewAssetLoader`, with quest and upgrade progress persisted locally on the device.

## Running Locally (Web)

```bash
npm install
npm run dev
