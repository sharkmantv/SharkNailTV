# TizenTube Cobalt SponsorBlock patch

Custom userscript for the uploaded TizenTube Cobalt 2.0.3 ARM APK.

- Upstream project: https://github.com/reisxd/TizenTube
- Upstream version: 1.15.2
- Pinned upstream commit: f99945a84ff767bf14ad8c1146e8e3fd49a3d628
- License: GPL-3.0-only (see LICENSE-TizenTube.txt)

## Changes
- Keeps the automatic SponsorBlock timer alive across repeated video timeupdate events.
- Runs automatic skipping independently of timeline overlay creation.
- Handles seeking into an active segment.
- Makes enabled sponsor segments automatic while preserving manual-only options for other categories.
- Includes the modified source files in source/.

This is an unofficial community patch and is not affiliated with the upstream maintainers.
