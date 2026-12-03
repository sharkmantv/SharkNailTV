const test = require('node:test')
const assert = require('node:assert/strict')
const policy = require('../src/preload/util/gpuUpscalerPolicy')

test('upscales 1080p landscape video to a 4K display target', () => {
    assert.deepEqual(
        policy.getTargetSize(1920, 1080, 3840, 2160),
        { width: 3840, height: 2160 }
    )
})

test('upscales 720p landscape video to a 4K display target', () => {
    assert.deepEqual(
        policy.getTargetSize(1280, 720, 3840, 2160),
        { width: 3840, height: 2160 }
    )
})

test('preserves portrait aspect ratio on a landscape 4K display', () => {
    assert.deepEqual(
        policy.getTargetSize(1080, 1920, 3840, 2160),
        { width: 1215, height: 2160 }
    )
})

test('does not activate on a display below 4K', () => {
    assert.equal(policy.getTargetSize(1920, 1080, 1920, 1080), null)
    assert.equal(policy.shouldEnable({ gpu_upscaling: true }, 1920, 1080), false)
})

test('does not rescale a source that already fills the 4K display', () => {
    assert.equal(policy.getTargetSize(3840, 2160, 3840, 2160), null)
})

test('the feature is opt-in', () => {
    assert.equal(policy.shouldEnable({ gpu_upscaling: false }, 3840, 2160), false)
    assert.equal(policy.shouldEnable({ gpu_upscaling: true }, 3840, 2160), true)
})

test('60 fps starts in the smooth profile, 30 fps starts balanced and 24 fps starts detail', () => {
    assert.equal(policy.getInitialProfileIndex(60), 2)
    assert.equal(policy.getInitialProfileIndex(30), 1)
    assert.equal(policy.getInitialProfileIndex(24), 0)
    assert.equal(policy.getInitialProfileIndex(0), 1)
})

test('adaptive profiles retain 4K display output while reducing internal render load', () => {
    assert.deepEqual(policy.getAdaptiveTargetSize(1920, 1080, 3840, 2160, 0), { width: 3840, height: 2160 })
    assert.deepEqual(policy.getAdaptiveTargetSize(1920, 1080, 3840, 2160, 1), { width: 3200, height: 1800 })
    assert.deepEqual(policy.getAdaptiveTargetSize(1920, 1080, 3840, 2160, 2), { width: 2560, height: 1440 })
})

test('adaptive target preserves portrait aspect ratio and does not downscale the source', () => {
    assert.deepEqual(policy.getAdaptiveTargetSize(1080, 1920, 3840, 2160, 2), { width: 1440, height: 2560 })
})

test('adaptive profile index stays within the available range', () => {
    assert.equal(policy.nextProfileIndex(0, -1), 0)
    assert.equal(policy.nextProfileIndex(1, 1), 2)
    assert.equal(policy.nextProfileIndex(2, 1), 2)
})

test('downgrades when dropped frames, missed presentations or render cost increase', () => {
    assert.equal(policy.shouldDowngrade({ droppedFrames: 2, frameBudgetMs: 16.7 }), true)
    assert.equal(policy.shouldDowngrade({ missedFrames: 3, frameBudgetMs: 16.7 }), true)
    assert.equal(policy.shouldDowngrade({ renderMs: 10, frameBudgetMs: 16.7 }), true)
    assert.equal(policy.shouldDowngrade({ droppedFrames: 0, missedFrames: 0, renderMs: 2, frameBudgetMs: 16.7 }), false)
})

test('upgrades only after a long stable period with low render cost', () => {
    assert.equal(policy.shouldUpgrade({ stableMs: 20000, droppedFrames: 0, missedFrames: 0, renderMs: 3, frameBudgetMs: 16.7 }), true)
    assert.equal(policy.shouldUpgrade({ stableMs: 5000, droppedFrames: 0, missedFrames: 0, renderMs: 3, frameBudgetMs: 16.7 }), false)
    assert.equal(policy.shouldUpgrade({ stableMs: 25000, droppedFrames: 1, missedFrames: 0, renderMs: 3, frameBudgetMs: 16.7 }), false)
})
