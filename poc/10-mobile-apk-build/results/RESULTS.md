# Résultats mesurés

| Candidat | Image | Étapes Dockerfile | Build froid | Rebuild chaud | Pic mémoire (froid) | APK | apksigner | 16 KB | Package | min/target SDK | ABIs |
|---|---|---|---|---|---|---|---|---|---|---|---|
| expo | 5410.0 MB | 7 | OK 236 s | OK 60 s | 5645 MiB | 67.0 MB | ok | ok | com.area.poc.expo | 24/36 | lib/arm64-v8a/lib/armeabi-v7a/lib/x86/lib/x86_64/ |
| flutter | 9861.4 MB | 7 | OK 338 s | OK 110 s | 3605 MiB | 48.2 MB | ok | ok | com.area.poc.area_poc_flutter | 24/36 | lib/arm64-v8a/lib/armeabi-v7a/lib/x86_64/ |
| kotlin | 1984.0 MB | 6 | OK 127 s | OK 99 s | 3115 MiB | 1.6 MB | ok | ok | com.area.poc.kotlin | 24/36 | lib/arm64-v8a/lib/armeabi-v7a/lib/x86/lib/x86_64/ |
| capacitor | 2361.9 MB | 7 | OK 112 s | OK 33 s | 2366 MiB | 1.2 MB | ok | ok | com.area.poc.capacitor | 26/37 |  |
| rncli | 5410.0 MB | 7 | OK 194 s | OK 18 s | 4572 MiB | 60.4 MB | ok | ok | com.area.poc.rncli | 24/36 | lib/arm64-v8a/lib/armeabi-v7a/lib/x86/lib/x86_64/ |

## Détail des étapes

- **expo cold** : npm_ci 3.6 s (ok), expo_prebuild 1.1 s (ok), gradle_assembleRelease 229.2 s (ok), keystore 0.3 s (ok), apksigner_sign 0.4 s (ok)
- **expo warm** : npm_ci 0.0 s (ok), expo_prebuild 0.7 s (ok), gradle_assembleRelease 56.1 s (ok), keystore 0.3 s (ok), apksigner_sign 0.4 s (ok)
- **flutter cold** : flutter_create 0.2 s (ok), flutter_pub_get 4.5 s (ok), flutter_build_apk 327.4 s (ok), keystore 1.0 s (ok), apksigner_sign 1.0 s (ok)
- **flutter warm** : flutter_pub_get 1.0 s (ok), flutter_build_apk 96.3 s (ok), keystore 0.5 s (ok), apksigner_sign 1.1 s (ok)
- **kotlin cold** : gradle_assembleRelease 119.2 s (ok), keystore 0.9 s (ok), apksigner_sign 0.4 s (ok)
- **kotlin warm** : gradle_assembleRelease 91.7 s (ok), keystore 1.3 s (ok), apksigner_sign 0.5 s (ok)
- **capacitor cold** : npm_ci 3.1 s (ok), vite_build 0.7 s (ok), cap_add 0.6 s (ok), cap_sync 0.5 s (ok), gradle_assembleRelease 103.9 s (ok), keystore 1.1 s (ok), apksigner_sign 0.8 s (ok)
- **capacitor warm** : npm_ci 0.0 s (ok), vite_build 1.7 s (ok), cap_sync 2.1 s (ok), gradle_assembleRelease 27.5 s (ok), keystore 0.6 s (ok), apksigner_sign 0.5 s (ok)
- **rncli cold** : npm_ci 3.9 s (ok), gradle_assembleRelease 184.5 s (ok), keystore 0.3 s (ok), apksigner_sign 0.4 s (ok)
- **rncli warm** : npm_ci 0.0 s (ok), gradle_assembleRelease 16.2 s (ok), keystore 0.3 s (ok), apksigner_sign 0.4 s (ok)
