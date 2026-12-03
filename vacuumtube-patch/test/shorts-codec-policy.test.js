const test = require('node:test')
const assert = require('node:assert/strict')
const {
    videoMimeForCodec,
    getPortraitVideoFormat,
    isPortraitFormatSupported
} = require('../src/preload/util/shortsCodecPolicy')

test('maps supported video codec families to Android decoder MIME types', () => {
    assert.equal(videoMimeForCodec('avc1.640028, mp4a.40.2'), 'video/avc')
    assert.equal(videoMimeForCodec('vp09.00.51.08'), 'video/x-vnd.on2.vp9')
    assert.equal(videoMimeForCodec('av01.0.08M.08'), 'video/av01')
    assert.equal(videoMimeForCodec('hvc1.1.6.L120'), 'video/hevc')
    assert.equal(videoMimeForCodec('mp4a.40.2'), null)
})

test('extracts decoder checks only for portrait Shorts formats', () => {
    assert.deepEqual(
        getPortraitVideoFormat('video/mp4; codecs="avc1.640028,mp4a.40.2"; width=1080; height=1920; framerate=59.94'),
        { mime: 'video/avc', width: 1080, height: 1920, frameRate: 59.94 }
    )
    assert.equal(
        getPortraitVideoFormat('video/mp4; codecs="avc1.640028"; width=1920; height=1080; framerate=60'),
        null
    )
    assert.equal(
        getPortraitVideoFormat('video/mp4; codecs="avc1.640028"; width=1080; height=1920'),
        { mime: 'video/avc', width: 1080, height: 1920, frameRate: 30 }
    ).mime,
        'video/avc'
    )
})

test('rejects a portrait format only when Android confirms it is unsupported', () => {
    const format = { mime: 'video/avc', width: 1080, height: 1920, frameRate: 60 }
    assert.equal(isPortraitFormatSupported({ isVideoFormatSupported: () => false }, format), false)
    assert.equal(isPortraitFormatSupported({ isVideoFormatSupported: () => true }, format), true)
    assert.equal(isPortraitFormatSupported(null, format), true)
    assert.equal(isPortraitFormatSupported({ isVideoFormatSupported: () => { throw new Error('bridge'); } }, format), true)
    assert.equal(isPortraitFormatSupported(null, null), true)
})
