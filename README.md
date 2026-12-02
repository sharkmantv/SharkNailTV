# SharkNailTV 5.4.0

Family stability release based on 5.3.0.

## Family defaults (applied once on first 5.4.0 launch)
- Custom ExoPlayer (the only selectable engine so Live TV SDR processing cannot be bypassed)
- Auto Detect: HLS/M3U8 first, MPEG-TS second, MPEG-DASH third
- 500 ms Live TV startup threshold
- OkHttp default network stack
- Live TV locked to Force SDR on Android 10+; on older Android versions HDR Live TV tracks are blocked and only SDR feeds are allowed
- Movies and Series use Auto/native HDR where supported
- Automatic Live FPS matching
- Xtream credentials and favourites are retained by the one-time family profile migration

## Playback
Auto advances HLS -> TS -> DASH on parser/container failures or HTTP 415 only. It does not mistake 401/403 authentication errors or ordinary server failures for a format mismatch. DASH is attempted only if the provider exposes a compatible .mpd stream. The app does not create or convert provider formats.

OkHttp uses Android's normal networking path and therefore follows the device's VPN routing. Cronet and Android HttpEngine remain optional, experimental alternatives and are not the family default. VPN routing still depends on the VPN app's per-app exclusions, split tunnelling, DNS and provider configuration.

## EPG
Provider EPG remains primary. Regional XMLTV supplements cover UK, USA, Canada, Australia and New Zealand when IDs/names match. Worldwide channels without a regional feed rely on provider EPG.
- Full schedule fetch no longer makes a redundant short-EPG request when the full schedule is present.
- Preview cache is 10 minutes; full schedule cache is 15 minutes.
- Regional feed completion refreshes only matching cached channels rather than clearing the entire EPG cache.

## Validation
CI checks playback/format policies, regional name matching, EPG fetch policy, APK compilation/signing, and emulator install/upgrade launch. Real-provider format availability, VPN routing on the family's actual VPN app, Live SDR output on each TV, VOD HDR, EPG completeness, audio sync and long-session stability still require device/provider testing.

## 5.4.1 audit candidate

- Adds fail-closed validation for the OTA APK asset name, release URL, version, size and SHA-256 digest.
- Adds automated tests for valid and invalid OTA manifests.
- The audit branch is build-only; OTA publication is restricted to release branches after all checks pass.
