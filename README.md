# SharkNailTV 5.3.0

Single consolidated playback and EPG update based on the 5.2.1 source branch.

- Live format preference persists as a real Auto value across app restarts and Xtream re-login. Fresh installs and playback reset default to Auto Detect.
- Auto live playback tries HLS/M3U8 first, then MPEG-TS, then MPEG-DASH only after a parser/container failure or HTTP 415. Manual HLS, TS and DASH selections remain available and receive one bounded alternate-format retry.
- DASH is supported only when the provider actually exposes a compatible .mpd stream. Media3 protocol modules do not manufacture DASH streams or convert Xtream URLs.
- OkHttp is the default network engine. Cronet and Android HttpEngine remain optional; unsupported/unavailable selections fall back to OkHttp.
- Regional English-language XMLTV supplements are supported for UK, USA, Canada, Australia and New Zealand. The XMLTV parser prefers English-language programme text and caches regional data locally. Worldwide English channels outside those feeds continue to use the provider's own EPG when supplied; the app does not invent a global schedule.
- Existing Xtream Codes login, catalogue, favourites, artwork, subtitles, audio, display controls and player features are retained.

Media3 remains pinned consistently at 1.12.0-rc01 with the matching FFmpeg extension. CI verifies playback policy tests, regional EPG name matching, signed APK integrity and direct upgrade launch. Real-provider HLS/TS/DASH compatibility, actual EPG coverage, 4K/HDR output, audio sync and long-session stability still require testing on the target TVs and provider streams.
