// Built-in ad blocker. Covers Innertube XHR, fetch JSON and direct JSON.parse paths.
const jsonMod = require('../util/jsonModifiers')
const xhrModifiers = require('../util/xhrModifiers')
const configManager = require('../config')
const { stripAdsDeep } = require('../util/adblockPolicy')
const config = configManager.get()

function isInnertubeUrl(url) {
    return typeof url === 'string' && url.indexOf('/youtubei/v1/') !== -1
}

function cleanBrowseAndSearch(json, url) {
    if (url.startsWith('/youtubei/v1/browse')) {
        const homeFeed = json.contents?.tvBrowseRenderer?.content?.tvSurfaceContentRenderer?.content?.sectionListRenderer
        if (homeFeed?.contents) {
            homeFeed.contents = homeFeed.contents.filter((row) =>
                !row.adSlotRenderer &&
                !row.promoShelfRenderer &&
                !row.shelfRenderer?.tvhtml5Metadata?.hideLogo
            )

            for (const feed of homeFeed.contents) {
                const horizontal = feed?.shelfRenderer?.content?.horizontalListRenderer
                if (horizontal?.items) horizontal.items = horizontal.items.filter((item) => !item.adSlotRenderer)
            }
        }
    } else if (url.startsWith('/youtubei/v1/search')) {
        const searchFeed = json.contents?.sectionListRenderer
        if (searchFeed?.contents) {
            searchFeed.contents = searchFeed.contents.filter((row) => !row.adSlotRenderer && !row.promoShelfRenderer)
            for (const feed of searchFeed.contents) {
                const horizontal = feed?.shelfRenderer?.content?.horizontalListRenderer
                if (horizontal?.items) horizontal.items = horizontal.items.filter((item) => !item.adSlotRenderer)
            }
        }
    }
}

module.exports = () => {
    xhrModifiers.addResponseModifier((url, text) => {
        if (!config.adblock || !isInnertubeUrl(url)) return;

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

    jsonMod.addModifier((json) => {
        if (!config.adblock || !json || typeof json !== 'object') return json

        const likelyInnertubeResponse =
            'adPlacements' in json || 'adSlots' in json || 'playerAds' in json ||
            'playerOverlayAds' in json || 'contents' in json || 'entries' in json ||
            'onResponseReceivedEndpoints' in json

        if (likelyInnertubeResponse) stripAdsDeep(json)
        return json
    })

    // fetch().json() bypasses XMLHttpRequest and JSON.parse in some WebView builds.
    // Patch only JSON responses, preserving the original Response object and metadata.
    if (typeof Response !== 'undefined' && Response.prototype?.json && !Response.prototype.__vacuumTubeAdblockPatched) {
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
