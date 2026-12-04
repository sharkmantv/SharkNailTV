const test = require('node:test')
const assert = require('node:assert/strict')
const {
    getAdaptivePortraitFormat,
    filterPortraitAdaptiveFormats
} = require('../src/preload/util/shortsCodecPolicy')

test('reads codec, dimensions and frame rate from actual YouTube adaptive formats', () => {
    assert.deepEqual(
        getAdaptivePortraitFormat({
            mimeType: 'video/mp4; codecs="avc1.640028"',
            width: 1080,
            height: 1920,
            fps: 59.94
        }),
        { mime: 'video/avc', width: 1080, height: 1920, frameRate: 59.94 }
    )
    assert.equal(
        getAdaptivePortraitFormat({
            mimeType: 'video/mp4; codecs="avc1.640028"',
            width: 1920,
            height: 1080,
            fps: 60
        }),
        null
    )
})

test('keeps landscape formats and prefers supported 30 fps AVC portrait formats', () => {
    const landscape = { mimeType: 'video/mp4; codecs="avc1.640028"', width: 1920, height: 1080, fps: 60 }
    const portrait60 = { mimeType: 'video/mp4; codecs="avc1.640028"', width: 1080, height: 1920, fps: 60 }
    const portrait30Avc = { mimeType: 'video/mp4; codecs="avc1.4d401f"', width: 720, height: 1280, fps: 30 }
    const portrait30Vp9 = { mimeType: 'video/webm; codecs="vp09.00.40.08"', width: 1080, height: 1920, fps: 30 }

    const filtered = filterPortraitAdaptiveFormats(
        [landscape, portrait60, portrait30Avc, portrait30Vp9],
        { isVideoFormatSupported: () => true }
    )

    assert.deepEqual(filtered, [landscape, portrait30Avc])
})

test('removes unsupported portrait formats when a supported lower-load fallback exists', () => {
    const unsupported = { mimeType: 'video/mp4; codecs="avc1.640028"', width: 1080, height: 1920, fps: 60 }
    const supportedFallback = { mimeType: 'video/mp4; codecs="avc1.4d401f"', width: 720, height: 1280, fps: 30 }
    const landscape = { mimeType: 'video/mp4; codecs="avc1.640028"', width: 1920, height: 1080, fps: 60 }

    const filtered = filterPortraitAdaptiveFormats(
        [landscape, unsupported, supportedFallback],
        { isVideoFormatSupported: (_mime, width) => width < 1000 }
    )

    assert.deepEqual(filtered, [landscape, supportedFallback])
})

test('preserves original streams if the bridge rejects every portrait candidate', () => {
    const portrait = { mimeType: 'video/mp4; codecs="avc1.640028"', width: 1080, height: 1920, fps: 60 }
    assert.deepEqual(
        filterPortraitAdaptiveFormats([portrait], { isVideoFormatSupported: () => false }),
        [portrait]
    )
})
