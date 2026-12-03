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
