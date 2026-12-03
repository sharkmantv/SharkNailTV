function getTargetSize(sourceWidth, sourceHeight, displayWidth, displayHeight) {
    const sw = Number(sourceWidth)
    const sh = Number(sourceHeight)
    const dw = Number(displayWidth)
    const dh = Number(displayHeight)

    if (![sw, sh, dw, dh].every(Number.isFinite) || sw <= 0 || sh <= 0 || dw < 3840 || dh < 2160) {
        return null
    }

    const scale = Math.min(dw / sw, dh / sh)
    if (!(scale > 1.001)) return null

    return {
        width: Math.max(1, Math.min(dw, Math.round(sw * scale))),
        height: Math.max(1, Math.min(dh, Math.round(sh * scale)))
    }
}

function shouldEnable(config, displayWidth, displayHeight) {
    return config?.gpu_upscaling === true
        && Number(displayWidth) >= 3840
        && Number(displayHeight) >= 2160
}

module.exports = {
    getTargetSize,
    shouldEnable
}
