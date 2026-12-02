# TizenTube Cobalt SponsorBlock patch

This branch hosts the patched userscript consumed by the custom TizenTube Cobalt 2.0.3 ARM build.

- Upstream project: https://github.com/reisxd/TizenTube
- Upstream version: 1.15.2
- Pinned upstream commit: ${UPSTREAM_SHA}
- License: GPL-3.0-only (see LICENSE-TizenTube.txt)

## Changes

- Keeps the automatic SponsorBlock timer alive across frequent HTML video timeupdate events instead of restarting its countdown on every event.
- Runs automatic skipping independently of timeline overlay creation.
- Handles playback seeks and segments that are already in progress.
- Makes enabled sponsor segments automatic; other categories can still be configured for manual-only skipping.
- Includes the corresponding modified source files in source/.

This is an unofficial community patch and is not affiliated with the upstream maintainers.


## Rebuilding

The corresponding upstream build inputs are included in `source/`: the userscript entrypoint, Rollup configuration, package manifest and lockfile, plus the modified SponsorBlock, policy, ad-block and settings modules. These files are based on upstream commit `f99945a84ff767bf14ad8c1146e8e3fd49a3d628`. From a checkout of that upstream commit, overlay the modified source files in `source/` onto the matching `mods/` paths, run `npm ci` and `npm run build` in `mods/`. The generated `dist/userScript.js` is the deployed `tiz.js`.
