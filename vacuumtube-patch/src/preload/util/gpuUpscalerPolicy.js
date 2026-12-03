const RENDER_PROFILES = [
    { name: 'Detail', width: 3840, height: 2160, sharpness: 0.18 },
    { name: 'Balanced', width: 3200, height: 1800, sharpness: 0.08 },
    { name: 'Smooth', width: 2560, height: 1440, sharpness: 0 }
]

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

function getAdaptiveTargetSize(sourceWidth, sourceHeight, displayWidth, displayHeight, profileIndex) {
    const profile = RENDER_PROFILES[Math.max(0, Math.min(RENDER_PROFILES.length - 1, Number(profileIndex) || 0))]
    const sw = Number(sourceWidth)
    const sh = Number(sourceHeight)
    const dw = Number(displayWidth)
    const dh = Number(displayHeight)
    const portrait = sh > sw
    const width = Math.min(portrait ? dh : dw, portrait ? profile.height : profile.width)
    const height = Math.min(portrait ? dw : dh, portrait ? profile.width : profile.height)

    if (![sw, sh, dw, dh, width, height].every(Number.isFinite)
        || sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0 || width <= 0 || height <= 0) {
        return null
    }

    const scale = Math.min(width / sw, height / sh)
    if (!(scale > 1.001)) return null

    return {
        width: Math.max(1, Math.min(width, Math.round(sw * scale))),
        height: Math.max(1, Math.min(height, Math.round(sh * scale)))
    }
}

function getInitialProfileIndex(frameRate) {
    const fps = Number(frameRate)
    if (!Number.isFinite(fps) || fps <= 0) return 1
    if (fps >= 50) return 2
    if (fps >= 25) return 1
    return 0
}

function shouldDowngrade(stats) {
    if (!stats || typeof stats !== 'object') return false
    const dropped = Number(stats.droppedFrames) || 0
    const missed = Number(stats.missedFrames) || 0
    const render = Number(stats.renderMs) || 0
    const budget = Number(stats.frameBudgetMs) || (1000 / 30)
    return dropped >= 2 || missed >= 3 || render > budget * 0.55
}

function shouldUpgrade(stats) {
    if (!stats || typeof stats !== 'object') return false
    const stableMs = Number(stats.stableMs) || 0
    const dropped = Number(stats.droppedFrames) || 0
    const missed = Number(stats.missedFrames) || 0
    const render = Number(stats.renderMs) || 0
    const budget = Number(stats.frameBudgetMs) || (1000 / 30)
    return stableMs >= 20000 && dropped === 0 && missed === 0 && render <= budget * 0.3
}

function nextProfileIndex(currentIndex, direction) {
    const index = Math.max(0, Math.min(RENDER_PROFILES.length - 1, Number(currentIndex) || 0))
    return Math.max(0, Math.min(RENDER_PROFILES.length - 1, index + (direction < 0 ? -1 : 1)))
}

function shouldEnable(config, displayWidth, displayHeight) {
    return config?.gpu_upscaling === true
        && Number(displayWidth) >= 3840
        && Number(displayHeight) >= 2160
}

module.exports = {
    RENDER_PROFILES,
    getTargetSize,
    getAdaptiveTargetSize,
    getInitialProfileIndex,
    shouldDowngrade,
    shouldUpgrade,
    nextProfileIndex,
    shouldEnable
}
