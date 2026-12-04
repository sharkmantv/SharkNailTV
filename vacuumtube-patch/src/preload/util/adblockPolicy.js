const AD_CONTAINER_KEYS = new Set([
    'adPlacements', 'adSlots', 'playerAds', 'playerOverlayAds',
    'adBreakHeartbeatParams', 'adLayoutLoggingData'
])

const AD_RENDERER_KEYS = new Set([
    'inFeedAdLayoutRenderer', 'displayAdRenderer', 'adPlacementRenderer',
    'adSlotRenderer', 'promotedVideoRenderer', 'promotedSparklesWebRenderer',
    'promotedSparklesTextSearchRenderer', 'promoShelfRenderer',
    'promotedItemRenderer', 'searchPyvRenderer', 'mastheadAdRenderer',
    'bannerAdRenderer', 'companionAdRenderer', 'instreamVideoAdRenderer',
    'adBreakRenderer'
])

function isAdItem(item) {
    if (!item || typeof item !== 'object') return false

    for (const key of AD_RENDERER_KEYS) {
        if (Object.prototype.hasOwnProperty.call(item, key)) return true
    }

    if (item.adClientParams?.isAd) return true
    if (item.command?.reelWatchEndpoint?.adClientParams?.isAd) return true
    if (item.reelWatchEndpoint?.adClientParams?.isAd) return true

    const reel = item.richItemRenderer?.content?.reelItemRenderer
    if (reel?.navigationEndpoint?.reelWatchEndpoint?.adClientParams?.isAd ||
        reel?.reelWatchEndpoint?.adClientParams?.isAd) return true

    if (item.videoRenderer?.isAd || item.videoRenderer?.isPromoted || item.videoRenderer?.promoted) return true
    if (item.compactVideoRenderer?.isAd || item.compactVideoRenderer?.isPromoted) return true
    return false
}

function stripAdsDeep(value, seen = new WeakSet()) {
    if (!value || typeof value !== 'object' || seen.has(value)) return false
    seen.add(value)
    let changed = false

    if (Array.isArray(value)) {
        for (let i = value.length - 1; i >= 0; i--) {
            if (isAdItem(value[i])) {
                value.splice(i, 1)
                changed = true
            } else {
                changed = stripAdsDeep(value[i], seen) || changed
            }
        }
        return changed
    }

    for (const key of Object.keys(value)) {
        const child = value[key]
        if (AD_CONTAINER_KEYS.has(key) || AD_RENDERER_KEYS.has(key) ||
            (key === 'reelWatchEndpoint' && child?.adClientParams?.isAd) ||
            isAdItem(child)) {
            delete value[key]
            changed = true
        } else {
            changed = stripAdsDeep(child, seen) || changed
        }
    }
    return changed
}

module.exports = { stripAdsDeep, isAdItem }
