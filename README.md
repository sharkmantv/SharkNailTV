# SHARK VacuumTube clean build

This branch is a build controller only. It intentionally contains no APK, extracted APK, old Android project, compiled preload bundle, Gradle output, or previous experimental patch.

Every run creates a fresh Windows runner workspace and fetches two pinned public source revisions:

- Android TV port: `jowvikz/VacuumTube-Android`, commit `66621cd06b5ac6fcae9e84dd9a1d2c6f58fe3eb1`.
- Official VacuumTube desktop source v2.1.1: `shy1132/VacuumTube`, commit `8f1ceab66da7cecf2077610ab2d2cb4d88224bf1`.

Only upstream preload modules verified compatible with the Android port are copied into the clean Android source tree. Android-specific WebView, DIAL, input, navigation and CSP integration remain from the Android port.

## Clean build defaults

- Built-in YouTube ad filtering: enabled.
- SponsorBlock: enabled for sponsor and self-promotion categories.
- AV1: disabled; VP9, VP8 and WebM remain available.
- Hardware decoding: enabled.
- Super-resolution removal: enabled.
- Shorts remain visible and portrait video remains contained.
- New package ID: `rocks.shy.vacuumtube.android.shark`.
- Version: `2.1.1-shark.1`.

The workflow builds and signs a debug APK, runs the upstream Android port smoke tests, verifies the APK, and uploads the result as a GitHub Actions artifact. It does not publish to the existing app's `main` branch or reuse previous build artifacts.

## Build output

GitHub Actions artifact: `SHARK-VacuumTube-2.1.1-clean`.
