// Built-in ad blocker. Filter YouTube Innertube XHR, fetch and parsed JSON responses.
const jsonMod = require('../util/jsonModifiers')
const xhrModifiers = require('../util/xhrModifiers')
const configManager = require('../config')
const { stripAdsDeep } = require('../util/adblockPolicy')
const config = configManager.get()

function endpointPath(url) {
    const raw = String(url || '')
    try {
        return new URL(raw, window.location.href).pathname
    } catch (_) {
        return raw.replace(/^https?:\/\/[^/]+/i, '').split(/[?#]/)[0]
    }
}

function isInnertubeUrl(url) {
    return endpointPath(url).includes('/youtubei/v1/')
}

function cleanBrowseAndSearch(json, url) {
    const path = endpointPath(url)
    if (path.startsWith('/youtubei/v1/browse')) {
        const homeFeed = json.contents?.tvBrowseRenderer?.content?.tvSurfaceContentRenderer?.content?.sectionListRenderer
        if (!homeFeed?.contents) return

        homeFeed.contents = homeFeed.contents.filter((row) =>
            !row.adSlotRenderer &&
            !row.promoShelfRenderer &&
            !row.shelfRenderer?.tvhtml5Metadata?.hideLogo
        )
        for (const feed of homeFeed.contents) {
            const horizontal = feed?.shelfRenderer?.content?.horizontalListRenderer
            if (horizontal?.items) horizontal.items = horizontal.items.filter((item) => !item.adSlotRenderer)
        }
    } else if (path.startsWith('/youtubei/v1/search')) {
        const searchFeed = json.contents?.sectionListRenderer
        if (!searchFeed?.contents) return

        searchFeed.contents = searchFeed.contents.filter((row) => !row.adSlotRenderer && !row.promoShelfRenderer)
        for (const feed of searchFeed.contents) {
            const horizontal = feed?.shelfRenderer?.content?.horizontalListRenderer
            if (horizontal?.items) horizontal.items = horizontal.items.filter((item) => !item.adSlotRenderer)
        }
    }
}

module.exports = () => {
    xhrModifiers.addResponseModifier((url, text) => {
        if (!config.adblock || !isInnertubeUrl(url) || typeof text !== 'string') return
        let json
        try {
            json = JSON.parse(text)
        } catch (_) {
            return
        }
        if (!json || typeof json !== 'object') return
        stripAdsDeep(json)
        cleanBrowseAndSearch(json, url)
        return JSON.stringify(json)
    })

    // Covers JSON.parse paths, including response.text() followed by JSON.parse().
    jsonMod.addModifier((json) => {
        if (config.adblock && json && typeof json === 'object') stripAdsDeep(json)
        return json
    })

    // Covers fetch().json(), which does not necessarily pass through the patched JSON.parse.
    if (typeof Response !== 'undefined' && Response.prototype?.json &&
        !Response.prototype.__vacuumTubeAdblockPatched) {
        const nativeJson = Response.prototype.json
        Object.defineProperty(Response.prototype, '__vacuumTubeAdblockPatched', { value: true })
        Response.prototype.json = function () {
            return nativeJson.apply(this, arguments).then((json) => {
                if (config.adblock && json && typeof json === 'object') stripAdsDeep(json)
                return json
            })
        }
    }
}

module.exports.endpointPath = endpointPath
module.exports.isInnertubeUrl = isInnertubeUrl
