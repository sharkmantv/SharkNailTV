const test = require('node:test')
const assert = require('node:assert/strict')
const {
    normalizeSegments,
    getNextEnabledSegment,
    getSegmentKey,
    getVideoIdFromPageUrl
} = require('../src/preload/util/sponsorblockPolicy')

test('normalizes valid SponsorBlock segments and drops malformed data', () => {
    const result = normalizeSegments([
        { category: 'sponsor', startTime: 30, endTime: 45 },
        { category: 'unknown', startTime: 10, endTime: 20 },
        { category: 'intro', startTime: 5, endTime: 5 },
        { category: 'selfpromo', startTime: 50, endTime: 60 }
    ])
    assert.deepEqual(result.map((s) => s.category), ['sponsor', 'selfpromo'])
})

test('selects the next enabled category and ignores completed segments', () => {
    const segments = normalizeSegments([
        { category: 'sponsor', startTime: 30, endTime: 45 },
        { category: 'intro', startTime: 5, endTime: 12 }
    ])
    const config = { sponsorblock: true, sponsorblock_skip_sponsor: true, sponsorblock_skip_intro: true }
    assert.equal(getNextEnabledSegment(segments, config, 0).category, 'intro')
    assert.equal(getNextEnabledSegment(segments, config, 13).category, 'sponsor')
    assert.equal(getNextEnabledSegment(segments, config, 46), null)
    assert.equal(getSegmentKey('video', segments[0]), 'video:intro:5:12')
})

test('SponsorBlock is disabled when the master switch is off', () => {
    const segments = normalizeSegments([{ category: 'sponsor', startTime: 30, endTime: 45 }])
    assert.equal(getNextEnabledSegment(segments, { sponsorblock: false, sponsorblock_skip_sponsor: true }, 0), null)
})

test('extracts video IDs from normal watch and Shorts routes', () => {
    assert.equal(getVideoIdFromPageUrl(new URL('https://www.youtube.com/watch?v=abc123')), 'abc123')
    assert.equal(getVideoIdFromPageUrl(new URL('https://www.youtube.com/shorts/short123')), 'short123')
    assert.equal(getVideoIdFromPageUrl(new URL('https://www.youtube.com/tv')), '')
})
