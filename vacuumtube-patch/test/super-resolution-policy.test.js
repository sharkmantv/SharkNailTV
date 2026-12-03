const test = require('node:test')
const assert = require('node:assert/strict')
const {
    shouldRemoveSuperResolution,
    getVideoContainerSizeOverride
} = require('../src/preload/util/superResolutionPolicy')

test('AI-upscaled 2160p formats are hidden unless explicitly enabled', () => {
    assert.equal(shouldRemoveSuperResolution({ allow_2160p_ai: false }), true)
    assert.equal(shouldRemoveSuperResolution({ allow_2160p_ai: true }), false)
    assert.equal(shouldRemoveSuperResolution({}), true)
    assert.equal(shouldRemoveSuperResolution(null), true)
})

test('the 2160p option raises a 1080p display cap to 4K, not 8K', () => {
    assert.equal(
        getVideoContainerSizeOverride({ allow_2160p_ai: true }, '1920x1080'),
        '3840x2160'
    )
    assert.equal(
        getVideoContainerSizeOverride({ allow_2160p_ai: false }, '1920x1080'),
        '1920x1080'
    )
})

test('the existing Unlock Resolution option retains its 8K behaviour', () => {
    assert.equal(
        getVideoContainerSizeOverride({ unlock_resolution: true, allow_2160p_ai: false }, '1920x1080'),
        '7680x4320'
    )
    assert.equal(
        getVideoContainerSizeOverride({ unlock_resolution: true, allow_2160p_ai: true }, '1920x1080'),
        '7680x4320'
    )
})
