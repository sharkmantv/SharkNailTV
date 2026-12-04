const { ipcRenderer } = require('electron')
const ui = require('../util/ui')
const css = require('../util/css')
const localeProvider = require('../util/localeProvider')
const configManager = require('../config')
const {
    SPONSORBLOCK_CATEGORIES,
    isEnabled,
    normalizeSegments,
    getNextEnabledSegment,
    getSegmentKey,
    getVideoIdFromPageUrl
} = require('../util/sponsorblockPolicy')
const config = configManager.get()

const SEGMENT_COLORS = {
    sponsor: '#00d400',
    selfpromo: '#ffff00',
    interaction: '#cc00ff',
    intro: '#00ffff',
    outro: '#0202ed',
    preview: '#008fd6',
    hook: '#395699',
    filler: '#7300ff'
}

async function getSegments(videoId) {
    const params = new URLSearchParams({
        videoID: videoId,
        service: 'YouTube',
        categories: JSON.stringify(SPONSORBLOCK_CATEGORIES)
    })

    const response = await fetch(`https://sponsor.ajay.app/api/skipSegments?${params}`)
    if (response.status === 404) return []
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`)

    const data = await response.json()
    if (!Array.isArray(data)) return []
    return normalizeSegments(data.map(({ segment, category }) => ({
        startTime: segment?.[0],
        endTime: segment?.[1],
        category
    })))
}

function getLayers(segments, from, to) {
    const layers = []
    for (const segment of segments) {
        if (segment.endTime <= from || segment.startTime >= to) continue

        const color = SEGMENT_COLORS[segment.category] || '#ffffff'
        const start = Math.max(0, (segment.startTime - from) / (to - from) * 100)
        const end = Math.min(100, (segment.endTime - from) / (to - from) * 100)
        layers.push(`linear-gradient(to right, transparent ${start}%, ${color} ${start}%, ${color} ${end}%, transparent ${end}%)`)
    }
    return layers.join(', ') || 'none'
}

function getChapters(duration) {
    const pieces = document.querySelectorAll('ytlr-multi-markers-player-bar-renderer [idomkey="progress-bar"] > [idomkey^="chapter-"]')
    if (pieces.length === 0 || !(duration > 0)) return null

    let total = 0
    for (const piece of pieces) total += parseFloat(piece.style.width)
    if (!(total > 0)) return null

    const chapters = []
    let start = 0
    for (const piece of pieces) {
        const width = parseFloat(piece.style.width)
        chapters.push({
            key: piece.getAttribute('idomkey'),
            from: start / total * duration,
            to: (start + width) / total * duration
        })
        start += width
    }
    return chapters
}

function showSegments(segments, duration, chapters) {
    if (segments.length === 0 || !(duration > 0)) {
        css.delete('sponsorblock-segments')
        return
    }

    const ordered = [...segments].sort((a, b) =>
        (a.endTime - a.startTime) - (b.endTime - b.startTime)
    )
    let style = `ytlr-progress-bar [idomkey="slider"]::after { background: ${getLayers(ordered, 0, duration)}; }`
    if (chapters) {
        for (const chapter of chapters) {
            style += `ytlr-multi-markers-player-bar-renderer [idomkey="${chapter.key}"]::after { background: ${getLayers(ordered, chapter.from, chapter.to)}; }`
        }
    }
    css.inject('sponsorblock-segments', style)
}

module.exports = async () => {
    await localeProvider.waitUntilAvailable()
    const locale = localeProvider.getLocale()

    css.inject('sponsorblock-bar', `
        ytlr-progress-bar [idomkey="slider"]::after,
        ytlr-multi-markers-player-bar-renderer [idomkey^="chapter-"]::after {
            content: '';
            position: absolute;
            inset: 0;
            pointer-events: none;
            opacity: 0.7;
        }
    `)

    let sponsorBlockSegments = []
    let chapters = null
    let activeVideoId = ''
    let activeVideo = null
    let attachVideoTimeout = null
    let skipTimeout = null
    let scheduledKey = ''
    let scheduledDueAt = 0
    let requestGeneration = 0

    const getDuration = () => document.querySelector('.html5-video-player')?.getDuration?.() || activeVideo?.duration || 0
    const updateSegments = () => showSegments(sponsorBlockSegments.filter((segment) => isEnabled(segment, config)), getDuration(), chapters)

    function clearSkipTimer() {
        if (skipTimeout !== null) clearTimeout(skipTimeout)
        skipTimeout = null
        scheduledKey = ''
        scheduledDueAt = 0
    }

    function detachVideo() {
        if (attachVideoTimeout !== null) clearTimeout(attachVideoTimeout)
        attachVideoTimeout = null
        clearSkipTimer()

        if (!activeVideo) return
        activeVideo.removeEventListener('play', onPlay)
        activeVideo.removeEventListener('pause', onPause)
        activeVideo.removeEventListener('timeupdate', onTimeUpdate)
        activeVideo.removeEventListener('seeking', onSeek)
        activeVideo.removeEventListener('seeked', onSeek)
        activeVideo.removeEventListener('ratechange', onTimeUpdate)
        activeVideo.removeEventListener('durationchange', updateSegments)
        activeVideo = null
    }

    function skipSegment(segment, videoId, video) {
        if (!video || video !== activeVideo || videoId !== activeVideoId || video.paused || !config.sponsorblock) return
        if (!isEnabled(segment, config) || video.currentTime >= segment.endTime - 0.05) return

        clearSkipTimer()
        console.info('[SponsorBlock] Skipping', segment.category, segment.startTime, segment.endTime)
        video.currentTime = Math.min(segment.endTime, video.duration || segment.endTime)

        const message = locale.sponsorblock?.[`${segment.category}_skipped`] || 'SponsorBlock skipped'
        ui.toast('VacuumTube', message)
        scheduleNextSkip()
    }

    function scheduleNextSkip() {
        if (!config.sponsorblock || !activeVideo || activeVideo.paused || !sponsorBlockSegments.length) {
            clearSkipTimer()
            return
        }

        const currentTime = activeVideo.currentTime
        const segment = getNextEnabledSegment(sponsorBlockSegments, config, currentTime)
        if (!segment) {
            clearSkipTimer()
            return
        }

        const key = getSegmentKey(activeVideoId, segment)
        const playbackRate = Math.max(0.25, activeVideo.playbackRate || 1)
        const delay = Math.max(0, ((segment.startTime - currentTime) / playbackRate) * 1000)

        // Keep the timer stable across frequent timeupdate events, but recalculate
        // if seeking or playback-rate changes make its deadline drift.
        if (skipTimeout !== null && scheduledKey === key && Math.abs((scheduledDueAt - Date.now()) - delay) < 750) {
            return
        }

        clearSkipTimer()
        scheduledKey = key
        scheduledDueAt = Date.now() + delay

        const expectedVideo = activeVideo
        const expectedVideoId = activeVideoId
        skipTimeout = setTimeout(() => {
            skipTimeout = null
            scheduledKey = ''
            scheduledDueAt = 0

            if (expectedVideo !== activeVideo || expectedVideoId !== activeVideoId ||
                !config.sponsorblock || !activeVideo || activeVideo.paused) return

            const now = activeVideo.currentTime
            if (now >= segment.endTime - 0.05) {
                scheduleNextSkip()
            } else if (now >= segment.startTime - 0.35) {
                skipSegment(segment, expectedVideoId, expectedVideo)
            } else {
                scheduleNextSkip()
            }
        }, delay)
    }

    function onPlay() {
        scheduleNextSkip()
    }

    function onPause() {
        clearSkipTimer()
    }

    function onTimeUpdate() {
        if (!activeVideo || activeVideo.paused || !config.sponsorblock) return

        const currentTime = activeVideo.currentTime
        const activeSegment = sponsorBlockSegments.find((segment) =>
            isEnabled(segment, config) &&
            currentTime >= segment.startTime - 0.15 &&
            currentTime < segment.endTime - 0.05
        )

        if (activeSegment) {
            skipSegment(activeSegment, activeVideoId, activeVideo)
        } else {
            scheduleNextSkip()
        }
    }

    function onSeek() {
        clearSkipTimer()
        onTimeUpdate()
    }

    function attachToVideo(videoId) {
        if (videoId !== activeVideoId || !config.sponsorblock) return

        if (attachVideoTimeout !== null) clearTimeout(attachVideoTimeout)
        attachVideoTimeout = null

        const video = document.querySelector('video')
        if (!video) {
            attachVideoTimeout = setTimeout(() => attachToVideo(videoId), 150)
            return
        }

        if (video !== activeVideo) {
            detachVideo()
            activeVideo = video
            activeVideo.addEventListener('play', onPlay)
            activeVideo.addEventListener('pause', onPause)
            activeVideo.addEventListener('timeupdate', onTimeUpdate)
            activeVideo.addEventListener('seeking', onSeek)
            activeVideo.addEventListener('seeked', onSeek)
            activeVideo.addEventListener('ratechange', onTimeUpdate)
            activeVideo.addEventListener('durationchange', updateSegments)
        }

        console.log('[SponsorBlock] Attached to video ID', activeVideoId)
        updateSegments()
        if (!activeVideo.paused) onTimeUpdate()
    }

    async function loadSegments(videoId) {
        const generation = ++requestGeneration
        try {
            const segments = await getSegments(videoId)
            if (generation !== requestGeneration || activeVideoId !== videoId) return

            sponsorBlockSegments = segments
            updateSegments()
            attachToVideo(videoId)
        } catch (error) {
            if (generation === requestGeneration) {
                console.error('[SponsorBlock] Failed to get segments for', videoId, error)
            }
        }
    }

    function onNavigate() {
        let pageUrl
        try {
            pageUrl = new URL(location.hash.substring(1), location.href)
        } catch (_) {
            return
        }

        const nextVideoId = getVideoIdFromPageUrl(pageUrl)
        if (nextVideoId === activeVideoId) {
            if (nextVideoId && config.sponsorblock && !activeVideo) attachToVideo(nextVideoId)
            return
        }

        requestGeneration++
        detachVideo()
        activeVideoId = nextVideoId || ''
        sponsorBlockSegments = []
        chapters = null
        updateSegments()

        if (activeVideoId && config.sponsorblock) loadSegments(activeVideoId)
    }

    function onConfigUpdate() {
        updateSegments()
        clearSkipTimer()

        if (!config.sponsorblock) return
        if (activeVideoId && sponsorBlockSegments.length === 0) loadSegments(activeVideoId)
        else onTimeUpdate()
    }

    ipcRenderer.on('config-update', onConfigUpdate)

    setInterval(() => {
        // YouTube TV can replace the video element without changing the video ID.
        if (activeVideoId && config.sponsorblock && sponsorBlockSegments.length > 0) {
            const currentVideo = document.querySelector('video')
            if (currentVideo && currentVideo !== activeVideo) attachToVideo(activeVideoId)
        }
        if (sponsorBlockSegments.length === 0) return
        const found = getChapters(getDuration())
        if (!found || JSON.stringify(found) === JSON.stringify(chapters)) return
        chapters = found
        updateSegments()
    }, 1000)

    window.addEventListener('hashchange', onNavigate)
    window.addEventListener('popstate', onNavigate)
    window.addEventListener('yt-navigate-finish', onNavigate)
    document.addEventListener('yt-page-data-updated', onNavigate)
    onNavigate()
}
