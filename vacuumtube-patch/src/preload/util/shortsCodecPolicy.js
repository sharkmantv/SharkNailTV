const VIDEO_CODECS = [
    ['avc1', 'video/avc'],
    ['avc3', 'video/avc'],
    ['vp09', 'video/x-vnd.on2.vp9'],
    ['vp08', 'video/x-vnd.on2.vp8'],
    ['av01', 'video/av01'],
    ['hev1', 'video/hevc'],
    ['hvc1', 'video/hevc']
]

function videoMimeForCodec(codecList) {
    if (typeof codecList !== 'string') return null
    const codecs = codecList.split(',').map((codec) => codec.trim().toLowerCase())
    for (const codec of codecs) {
        const match = VIDEO_CODECS.find(([prefix]) => codec.startsWith(prefix))
        if (match) return match[1]
    }
    return null
}

function getPortraitVideoFormat(type) {
    if (typeof type !== 'string') return null

    const parts = type.split(';')
    const values = {}
    for (const part of parts.slice(1)) {
        const separator = part.indexOf('=')
        if (separator < 0) continue
        const key = part.slice(0, separator).trim().toLowerCase()
        values[key] = part.slice(separator + 1).trim().replace(/^"|"$/g, '')
    }

    const width = Number(values.width)
    const height = Number(values.height)
    const frameRate = Number(values.framerate || 30)
    if (!(width > 0 && height > width && frameRate > 0)) return null

    const mime = videoMimeForCodec(values.codecs)
    if (!mime) return null

    return { mime, width, height, frameRate }
}

function isPortraitFormatSupported(bridge, format) {
    if (!format || !bridge || typeof bridge.isVideoFormatSupported !== 'function') return true
    try {
        return bridge.isVideoFormatSupported(
            format.mime,
            format.width,
            format.height,
            format.frameRate
        ) !== false
    } catch (_) {
        return true
    }
}

function getAdaptivePortraitFormat(format) {
    if (!format || typeof format !== 'object') return null
    const width = Number(format.width)
    const height = Number(format.height)
    if (!(width > 0 && height > width)) return null

    const mimeType = String(format.mimeType || '')
    const codecMatch = /codecs\s*=\s*["']?([^"';]+)["']?/i.exec(mimeType)
    if (!codecMatch) return null

    const mime = videoMimeForCodec(codecMatch[1])
    if (!mime) return null

    const frameRate = Number(format.fps || format.frameRate || 30)
    if (!(frameRate > 0)) return null

    return { mime, width, height, frameRate }
}

/**
 * Filter YouTube's actual player-response formats, not only MIME capability
 * declarations. Landscape formats are never changed. When supported portrait
 * formats exist, prefer 30 fps and AVC because those are generally lighter to
 * decode on Android TV. If the device bridge rejects every candidate, preserve
 * the original list rather than accidentally making the Short unplayable.
 */
function filterPortraitAdaptiveFormats(formats, bridge) {
    if (!Array.isArray(formats)) return formats

    const recognized = formats
        .map((original) => ({ original, format: getAdaptivePortraitFormat(original) }))
        .filter((entry) => entry.format)

    if (recognized.length === 0) return formats

    let supported = recognized.filter((entry) =>
        isPortraitFormatSupported(bridge, entry.format)
    )
    if (supported.length === 0) return formats

    const thirtyFps = supported.filter((entry) => entry.format.frameRate <= 30)
    if (thirtyFps.length > 0) supported = thirtyFps

    const avc = supported.filter((entry) => entry.format.mime === 'video/avc')
    if (avc.length > 0) supported = avc

    const keep = new Set(supported.map((entry) => entry.original))
    return formats.filter((original) => {
        const parsed = getAdaptivePortraitFormat(original)
        return !parsed || keep.has(original)
    })
}

module.exports = {
    videoMimeForCodec,
    getPortraitVideoFormat,
    isPortraitFormatSupported,
    getAdaptivePortraitFormat,
    filterPortraitAdaptiveFormats
}
