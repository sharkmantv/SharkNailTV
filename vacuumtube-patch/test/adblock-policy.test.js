const test = require('node:test')
const assert = require('node:assert/strict')
const { stripAdsDeep } = require('../src/preload/util/adblockPolicy')

test('removes video ad placements and ad slots recursively', () => {
    const response = {
        adPlacements: [{ slot: 1 }],
        adSlots: [{ slot: 2 }],
        playerResponse: {
            playerAds: [{ ad: true }],
            playerOverlayAds: [{ overlay: true }],
            playabilityStatus: { status: 'OK' }
        }
    }

    assert.equal(stripAdsDeep(response), true)
    assert.equal('adPlacements' in response, false)
    assert.equal('adSlots' in response, false)
    assert.equal('playerAds' in response.playerResponse, false)
    assert.equal('playerOverlayAds' in response.playerResponse, false)
    assert.equal(response.playerResponse.playabilityStatus.status, 'OK')
})

test('filters ad renderers while preserving normal video cards', () => {
    const response = {
        contents: [
            { adSlotRenderer: { slotId: 'a' } },
            { promotedVideoRenderer: { videoId: 'ad' } },
            { videoRenderer: { videoId: 'normal', title: 'Normal video' } }
        ]
    }

    stripAdsDeep(response)
    assert.equal(response.contents.length, 1)
    assert.equal(response.contents[0].videoRenderer.videoId, 'normal')
})

test('filters Shorts entries marked as ads', () => {
    const response = {
        entries: [
            { command: { reelWatchEndpoint: { adClientParams: { isAd: true } } } },
            { command: { reelWatchEndpoint: { videoId: 'normal' } } }
        ]
    }

    stripAdsDeep(response)
    assert.equal(response.entries.length, 1)
    assert.equal(response.entries[0].command.reelWatchEndpoint.videoId, 'normal')
})
