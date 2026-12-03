const SPONSORBLOCK_CATEGORIES = [
    'sponsor', 'selfpromo', 'interaction', 'intro', 'outro', 'preview', 'hook', 'filler'
]

function isEnabled(segment, config) {
    return !!config.sponsorblock && !!config[`sponsorblock_skip_${segment.category}`]
}

function normalizeSegments(segments) {
    if (!Array.isArray(segments)) return []
    return segments.filter((segment) =>
        segment &&
        SPONSORBLOCK_CATEGORIES.includes(segment.category) &&
        Number.isFinite(segment.startTime) &&
        Number.isFinite(segment.endTime) &&
        segment.endTime > segment.startTime
    ).sort((a, b) => a.startTime - b.startTime)
}

function getNextEnabledSegment(segments, config, currentTime) {
    if (!Number.isFinite(currentTime)) return null
    return (segments || []).find((segment) =>
        isEnabled(segment, config) && segment.endTime > currentTime + 0.05
    ) || null
}

function getSegmentKey(videoId, segment) {
    return `${videoId}:${segment.category}:${segment.startTime}:${segment.endTime}`
}

module.exports = {
    SPONSORBLOCK_CATEGORIES,
    isEnabled,
    normalizeSegments,
    getNextEnabledSegment,
    getSegmentKey
}
