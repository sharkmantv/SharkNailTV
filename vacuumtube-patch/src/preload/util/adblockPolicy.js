const AD_CONTAINER_KEYS = new Set([
    'adPlacements',
    'adSlots',
    'playerAds',
    'playerOverlayAds',
    'adBreakHeartbeatParams',
    'adLayoutLoggingData',
    'inFeedAdLayoutRenderer',
    'displayAdRenderer',
    'adPlacementRenderer',
    'adSlotRenderer',
    'promotedVideoRenderer',
    'promotedSparklesWebRenderer',
    'promoShelfRenderer',
    'promotedItemRenderer'
]);

function isAdItem(item) {
    if (!item || typeof item !== 'object') return false;

    for (const key of AD_CONTAINER_KEYS) {
        if (Object.prototype.hasOwnProperty.call(item, key)) return true;
    }

    if (item.command?.reelWatchEndpoint?.adClientParams?.isAd) return true;
    if (item.reelWatchEndpoint?.adClientParams?.isAd) return true;
    if (item.videoRenderer?.isAd || item.videoRenderer?.isPromoted) return true;

    return false;
}

function stripAdsDeep(value, seen = new WeakSet()) {
    if (!value || typeof value !== 'object') return false;
    if (seen.has(value)) return false;
    seen.add(value);

    let changed = false;

    if (Array.isArray(value)) {
        for (let i = value.length - 1; i >= 0; i--) {
            if (isAdItem(value[i])) {
                value.splice(i, 1);
                changed = true;
            } else {
                changed = stripAdsDeep(value[i], seen) || changed;
            }
        }
        return changed;
    }

    for (const key of Object.keys(value)) {
        if (AD_CONTAINER_KEYS.has(key)) {
            delete value[key];
            changed = true;
            continue;
        }

        if (key === 'adClientParams' && value[key]?.isAd) {
            delete value[key];
            changed = true;
            continue;
        }

        changed = stripAdsDeep(value[key], seen) || changed;
    }

    return changed;
}

module.exports = { stripAdsDeep, isAdItem };
