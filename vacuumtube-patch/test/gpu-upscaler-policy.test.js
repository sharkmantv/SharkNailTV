const test = require('node:test')
const assert = require('node:assert/strict')
const policy = require('../src/preload/util/gpuUpscalerPolicy')

test('upscales 1080p landscape video with one fixed Balanced GPU target', () => {
    assert.deepEqual(
        policy.getTargetSize(1920, 1080, 3840, 2160),
        { width: 3200, height: 1800 }
    )
})

test('upscales 720p landscape video with the same fixed Balanced target', () => {
    assert.deepEqual(
        policy.getTargetSize(1280, 720, 3840, 2160),
        { width: 3200, height: 1800 }
    )
})

test('preserves portrait aspect ratio with the same fixed profile', () => {
    assert.deepEqual(
        policy.getTargetSize(1080, 1920, 3840, 2160),
        { width: 1215, height: 2160 }
    )
})

test('does not activate on a display below 4K', () => {
    assert.equal(policy.getTargetSize(1920, 1080, 1920, 1080), null)
    assert.equal(policy.shouldEnable({ gpu_upscaling: true }, 1920, 1080), false)
})

test('does not rescale a source that already fills the fixed GPU target', () => {
    assert.equal(policy.getTargetSize(3200, 1800, 3840, 2160), null)
})

test('the feature is opt-in and uses one Balanced profile only', () => {
    assert.equal(policy.shouldEnable({ gpu_upscaling: false }, 3840, 2160), false)
    assert.equal(policy.shouldEnable({ gpu_upscaling: true }, 3840, 2160), true)
    assert.deepEqual(policy.FIXED_PROFILE, {
        name: 'Balanced',
        width: 3200,
        height: 1800,
        sharpness: 0.08
    })
})
