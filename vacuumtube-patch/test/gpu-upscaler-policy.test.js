const test = require('node:test')
const assert = require('node:assert/strict')
const policy = require('../src/preload/util/gpuUpscalerPolicy')

test('upscales 1080p landscape video to the full 3840x2160 GPU target', () => {
    assert.deepEqual(
        policy.getTargetSize(1920, 1080, 3840, 2160),
        { width: 3840, height: 2160 }
    )
})

test('upscales 720p landscape video to the full 3840x2160 GPU target', () => {
    assert.deepEqual(
        policy.getTargetSize(1280, 720, 3840, 2160),
        { width: 3840, height: 2160 }
    )
})

test('upscales portrait video to the full 2160x3840 portrait target', () => {
    assert.deepEqual(
        policy.getTargetSize(1080, 1920, 3840, 2160),
        { width: 2160, height: 3840 }
    )
})

test('does not activate on a display below 4K', () => {
    assert.equal(policy.getTargetSize(1920, 1080, 1920, 1080), null)
    assert.equal(policy.shouldEnable({ gpu_upscaling: true }, 1920, 1080), false)
})

test('does not rescale a source that already fills the full 4K target', () => {
    assert.equal(policy.getTargetSize(3840, 2160, 3840, 2160), null)
})

test('the feature remains opt-in and uses one Full 4K profile only', () => {
    assert.equal(policy.shouldEnable({ gpu_upscaling: false }, 3840, 2160), false)
    assert.equal(policy.shouldEnable({ gpu_upscaling: true }, 3840, 2160), true)
    assert.deepEqual(policy.FIXED_PROFILE, {
        name: 'Full 4K',
        width: 3840,
        height: 2160,
        sharpness: 0.08
    })
})
