# SharkNailTV 5.4.0

Family-stability release based on 5.3.0.

## Standard family OTA profile
On the first launch after upgrading to 5.4.0, every family device receives the same playback defaults once, while Xtream credentials, favourites and other account data are retained:
- Custom ExoPlayer
- Auto Detect V2: MPEG-TS first, HLS/M3U8 second, MPEG-DASH third
- 500 ms Live TV startup threshold
- OkHttp as the default network engine
- Force SDR for all Live TV
- Auto/native HDR for Movies and Series
- Automatic Live FPS matching

The migration is version-keyed and does not reset these defaults on subsequent launches. Users can still change preferences manually afterwards.

## Playback fallback
Auto Detect V2 advances TS -> HLS -> DASH on parser/container errors or HTTP 415 only. Authentication, missing-channel and server errors are not misclassified as format errors. DASH is attempted only where the provider exposes a compatible .mpd endpoint. The app does not convert or manufacture stream formats.

## VPN compatibility
OkHttp remains the default and uses Android's normal network routing, so standard Android VPN apps can route IPTV traffic through the VPN. The app does not request VPN permissions or intentionally bypass Android VPN routing. Cronet and Android HttpEngine remain optional experiments; VPN behavior can vary with per-app VPN exclusions, split tunnelling, DNS configuration and the VPN provider. Validate using the actual VPN app and IPTV provider. Do not enable a competing proxy or DNS override inside the player.

## EPG
Provider EPG remains primary. Regional XMLTV supplements cover UK, USA, Canada, Australia and New Zealand when channel IDs or names can be matched. Worldwide channels rely on provider EPG where no regional feed exists.

## Validation boundary
CI validates policy tests, signed APK integrity and emulator install/upgrade launch. Real provider stream format availability, family TVs, VPN routing, live SDR output, HDR VOD, EPG completeness, audio sync and long-session stability require device/provider testing.
