const FIXED_PROFILE = {
    name: 'Balanced',
    width: 3200,
    height: 1800,
    sharpness: 0.08
}

function getTargetSize(sourceWidth, sourceHeight, displayWidth, displayHeight) {
    const sw = Number(sourceWidth)
    const sh = Number(sourceHeight)
    const dw = Number(displayWidth)
    const dh = Number(displayHeight)
    const portrait = sh > sw
    const maxWidth = portrait ? Math.min(dh, FIXED_PROFILE.height) : Math.min(dw, FIXED_PROFILE.width)
    const maxHeight = portrait ? Math.min(dw, FIXED_PROFILE.width) : Math.min(dh, FIXED_PROFILE.height)

    if (![sw, sh, dw, dh, maxWidth, maxHeight].every(Number.isFinite)
        || sw <= 0 || sh <= 0 || dw < 3840 || dh < 2160 || maxWidth <= 0 || maxHeight <= 0) {
        return null
    }

    const scale = Math.min(maxWidth / sw, maxHeight / sh)
    if (!(scale > 1.001)) return null

    return {
        width: Math.max(1, Math.min(maxWidth, Math.round(sw * scale))),
        height: Math.max(1, Math.min(maxHeight, Math.round(sh * scale)))
    }
}

function shouldEnable(config, displayWidth, displayHeight) {
    return config?.gpu_upscaling === true
        && Number(displayWidth) >= 3840
        && Number(displayHeight) >= 2160
}

module.exports = {
    FIXED_PROFILE,
    getTargetSize,
    shouldEnable
}
