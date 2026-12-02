# Résultats mesurés

| Candidat | Image | Étapes Dockerfile | Build froid | Rebuild chaud | Pic mémoire (froid) | APK | apksigner | 16 KB | Package | min/target SDK | ABIs |
|---|---|---|---|---|---|---|---|---|---|---|---|
| expo | 5410.0 MB | 7 | OK 236 s | OK 60 s | 5645 MiB | 67.0 MB | ok | ok | com.area.poc.expo | 24/36 | lib/arm64-v8a/lib/armeabi-v7a/lib/x86/lib/x86_64/ |
| flutter | 10174.2 MB | 7 | OK 163 s | OK 25 s | 3794 MiB | 48.2 MB | ok | ok | com.area.poc.area_poc_flutter | 24/36 | lib/arm64-v8a/lib/armeabi-v7a/lib/x86_64/ |
| kotlin | 1984.0 MB | 6 | OK 83 s | OK 41 s | 3495 MiB | 1.6 MB | ok | ok | com.area.poc.kotlin | 24/36 | lib/arm64-v8a/lib/armeabi-v7a/lib/x86/lib/x86_64/ |
| capacitor | 2386.8 MB | 7 | OK 66 s | OK 10 s | 2536 MiB | 1.2 MB | ok | ok | com.area.poc.capacitor | 26/37 |  |
| rncli | 5410.0 MB | 7 | OK 194 s | OK 18 s | 4572 MiB | 60.4 MB | ok | ok | com.area.poc.rncli | 24/36 | lib/arm64-v8a/lib/armeabi-v7a/lib/x86/lib/x86_64/ |

## Détail des étapes

- **expo cold** : npm_ci 3.6 s (ok), expo_prebuild 1.1 s (ok), gradle_assembleRelease 229.2 s (ok), keystore 0.3 s (ok), apksigner_sign 0.4 s (ok)
- **expo warm** : npm_ci 0.0 s (ok), expo_prebuild 0.7 s (ok), gradle_assembleRelease 56.1 s (ok), keystore 0.3 s (ok), apksigner_sign 0.4 s (ok)
- **flutter cold** : flutter_create 0.2 s (ok), flutter_pub_get 2.0 s (ok), flutter_build_apk 157.5 s (ok), keystore 0.3 s (ok), apksigner_sign 0.4 s (ok)
- **flutter warm** : flutter_pub_get 0.4 s (ok), flutter_build_apk 21.4 s (ok), keystore 0.3 s (ok), apksigner_sign 0.3 s (ok)
- **kotlin cold** : gradle_assembleRelease 80.3 s (ok), keystore 0.3 s (ok), apksigner_sign 0.2 s (ok)
- **kotlin warm** : gradle_assembleRelease 37.7 s (ok), keystore 0.3 s (ok), apksigner_sign 0.2 s (ok)
- **capacitor cold** : npm_ci 1.4 s (ok), vite_build 0.3 s (ok), cap_add 0.3 s (ok), cap_sync 0.2 s (ok), gradle_assembleRelease 59.6 s (ok), keystore 0.3 s (ok), apksigner_sign 0.3 s (ok)
- **capacitor warm** : npm_ci 0.0 s (ok), vite_build 0.4 s (ok), cap_sync 0.3 s (ok), gradle_assembleRelease 6.7 s (ok), keystore 0.3 s (ok), apksigner_sign 0.3 s (ok)
- **rncli cold** : npm_ci 3.9 s (ok), gradle_assembleRelease 184.5 s (ok), keystore 0.3 s (ok), apksigner_sign 0.4 s (ok)
- **rncli warm** : npm_ci 0.0 s (ok), gradle_assembleRelease 16.2 s (ok), keystore 0.3 s (ok), apksigner_sign 0.4 s (ok)
