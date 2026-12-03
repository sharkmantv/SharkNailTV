// Adaptive device-side 4K output upscaler for YouTube HTML5 video.
// It starts with a frame-rate-appropriate profile, reduces GPU work when frames
// are dropped, and only restores detail after a sustained stable period.
// The physical Android TV output remains 4K; the internal GPU render target may
// step down to 3200x1800 or 2560x1440 so the TV compositor can finish the scale.

const configManager = require('../config')
const { ipcRenderer } = require('electron')
const policy = require('../util/gpuUpscalerPolicy')

const TAG = '[VacuumTube GPU Upscaling]'
const MAX_OUTPUT_WIDTH = 3840
const MAX_OUTPUT_HEIGHT = 2160
const PERF_CHECK_MS = 2500
const STABLE_UPGRADE_MS = 20000

let state = null
let syncQueued = false
let lastRequestedMode = null
let modeRetryCount = 0
let retryTimer = null
let disabledVideo = null

const VERTEX_SHADER = [
    'attribute vec2 a_position;',
    'varying vec2 v_uv;',
    'void main() {',
    '  v_uv = a_position * 0.5 + 0.5;',
    '  gl_Position = vec4(a_position, 0.0, 1.0);',
    '}'
].join('\n')

const FRAGMENT_SHADER = [
    'precision mediump float;',
    'uniform sampler2D u_video;',
    'uniform vec2 u_texel;',
    'uniform float u_sharpness;',
    'varying vec2 v_uv;',
    'void main() {',
    '  vec3 center = texture2D(u_video, v_uv).rgb;',
    '  if (u_sharpness > 0.001) {',
    '    vec3 north = texture2D(u_video, v_uv + vec2(0.0, u_texel.y)).rgb;',
    '    vec3 south = texture2D(u_video, v_uv - vec2(0.0, u_texel.y)).rgb;',
    '    vec3 east = texture2D(u_video, v_uv + vec2(u_texel.x, 0.0)).rgb;',
    '    vec3 west = texture2D(u_video, v_uv - vec2(u_texel.x, 0.0)).rgb;',
    '    vec3 average = (north + south + east + west) * 0.25;',
    '    vec3 detail = center - average;',
    '    float edge = clamp(length(detail) * 3.0, 0.0, 1.0);',
    '    center = clamp(center + detail * u_sharpness * edge, 0.0, 1.0);',
    '  }',
    '  gl_FragColor = vec4(center, 1.0);',
    '}'
].join('\n')

function displayInfo() {
    try {
        const raw = window.AndroidBridge?.getDisplayInfo?.()
        const info = typeof raw === 'string' ? JSON.parse(raw) : raw
        if (info && Number(info.width) > 0 && Number(info.height) > 0) return info
    } catch (error) {
        console.warn(TAG, 'could not read display resolution', error)
    }
    return null
}

function request4kMode(enabled) {
    if (lastRequestedMode === enabled) return
    lastRequestedMode = enabled
    try {
        window.AndroidBridge?.set4kOutputMode?.(enabled)
        console.info(TAG, enabled ? 'requested Android 4K output mode' : 'released Android 4K output mode')
    } catch (error) {
        console.warn(TAG, 'could not request Android 4K output mode', error)
    }
}

function findVideo() {
    return document.querySelector('video.html5-main-video')
        || document.querySelector('#movie_player video')
        || document.querySelector('video')
}

function findVideoContainer(video) {
    let node = video.parentElement
    while (node && node !== document.body) {
        if (node.classList && node.classList.contains('html5-video-container')) return node
        node = node.parentElement
    }
    return video.parentElement
}

function setBadge(parent, text, success, persistent) {
    if (!parent) return null
    const badge = document.createElement('div')
    badge.className = 'vt-gpu-upscaler-status'
    badge.textContent = text
    badge.style.cssText = [
        'position:absolute',
        'top:12px',
        'right:12px',
        'z-index:2147483647',
        'pointer-events:none',
        'padding:7px 10px',
        'border-radius:6px',
        'font:600 12px Roboto,Arial,sans-serif',
        'letter-spacing:0.2px',
        'color:#fff',
        'background:' + (success ? 'rgba(18,112,67,0.92)' : 'rgba(125,72,20,0.92)'),
        'box-shadow:0 2px 8px rgba(0,0,0,0.35)'
    ].join(';')
    const originalPosition = parent.style.position
    if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative'
    parent.appendChild(badge)
    if (!persistent) {
        setTimeout(() => {
            if (badge.parentNode) badge.parentNode.removeChild(badge)
            if (originalPosition === '' && parent.style.position === 'relative') parent.style.position = ''
        }, 6500)
    }
    return { element: badge, originalPosition, parent }
}

function showTransient(video, message, success = false) {
    const parent = findVideoContainer(video)
    if (!parent) return
    const result = setBadge(parent, message, success, false)
    if (result && result.originalPosition === '') {
        setTimeout(() => {
            if (result.parent.style.position === 'relative'
                && !result.parent.querySelector('.vt-gpu-upscaler-canvas')) {
                result.parent.style.position = ''
            }
        }, 6600)
    }
}

function compileShader(gl, type, source) {
    const shader = gl.createShader(type)
    if (!shader) throw new Error('WebGL could not allocate a shader')
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader) || 'unknown shader compile error'
        gl.deleteShader(shader)
        throw new Error(message)
    }
    return shader
}

function createProgram(gl) {
    const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    const program = gl.createProgram()
    if (!program) throw new Error('WebGL could not allocate a program')

    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.linkProgram(program)
    gl.deleteShader(vertex)
    gl.deleteShader(fragment)

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const message = gl.getProgramInfoLog(program) || 'unknown program link error'
        gl.deleteProgram(program)
        throw new Error(message)
    }

    return program
}

function makeRenderer(canvas) {
    const gl = canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance'
    })
    if (!gl) throw new Error('WebGL is unavailable')

    const program = createProgram(gl)
    const position = gl.getAttribLocation(program, 'a_position')
    const texel = gl.getUniformLocation(program, 'u_texel')
    const sharpness = gl.getUniformLocation(program, 'u_sharpness')
    const sampler = gl.getUniformLocation(program, 'u_video')
    const texture = gl.createTexture()
    const buffer = gl.createBuffer()

    if (!texture || !buffer) throw new Error('WebGL could not allocate video resources')

    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        -1, -1, 1, -1, -1, 1, 1, 1
    ]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.uniform1i(sampler, 0)
    gl.uniform1f(sharpness, 0)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)

    return {
        gl, program, texture, texel, sharpness, sampler, buffer,
        uploadedWidth: 0, uploadedHeight: 0, firstDraw: true,
        maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE)
    }
}

function removeState() {
    if (!state) return

    const old = state
    state = null

    if (old.raf) cancelAnimationFrame(old.raf)
    if (old.videoFrameCallback && old.video.cancelVideoFrameCallback) {
        try { old.video.cancelVideoFrameCallback(old.videoFrameCallback) } catch (_) {}
    }

    old.video.removeEventListener('play', old.onPlay)
    old.video.removeEventListener('pause', old.onPause)
    old.video.removeEventListener('seeked', old.onSeeked)
    old.video.removeEventListener('loadeddata', old.onLoadedData)
    old.video.removeEventListener('emptied', old.onEmptied)

    if (old.resizeObserver) old.resizeObserver.disconnect()
    if (old.canvas && old.canvas.parentNode) old.canvas.parentNode.removeChild(old.canvas)
    if (old.badge?.element?.parentNode) old.badge.element.parentNode.removeChild(old.badge.element)

    if (old.video.style.opacity === '0.001') old.video.style.opacity = old.originalOpacity
    if (old.restoreParentPosition && old.parent.style.position === 'relative') {
        old.parent.style.position = old.originalParentPosition
    }

    try {
        old.renderer?.gl.getExtension('WEBGL_lose_context')?.loseContext()
    } catch (_) {}
}

function getTarget(current) {
    return policy.getAdaptiveTargetSize(
        current.video.videoWidth,
        current.video.videoHeight,
        Math.min(MAX_OUTPUT_WIDTH, Number(current.display.width)),
        Math.min(MAX_OUTPUT_HEIGHT, Number(current.display.height)),
        current.profileIndex
    )
}

function profileLabel(current, target) {
    const profile = policy.RENDER_PROFILES[current.profileIndex]
    return '4K GPU ACTIVE · ' + current.video.videoWidth + '×' + current.video.videoHeight
        + ' → GPU ' + target.width + '×' + target.height
        + ' → 3840×2160 DISPLAY · ' + profile.name
}

function updateBadge(current, target) {
    const text = profileLabel(current, target)
    if (current.badge?.element) {
        if (current.badgeText !== text) current.badge.element.textContent = text
    } else {
        current.badge = setBadge(current.parent, text, true, true)
    }
    current.badgeText = text
}

function applyProfile(current) {
    const target = getTarget(current)
    if (!target) return false

    const sizeChanged = current.canvas.width !== target.width || current.canvas.height !== target.height
    const profileChanged = current.appliedProfileIndex !== current.profileIndex

    if (sizeChanged) {
        current.canvas.width = target.width
        current.canvas.height = target.height
        current.renderer.gl.viewport(0, 0, target.width, target.height)
        current.renderer.uploadedWidth = 0
        current.renderer.uploadedHeight = 0
    }

    if (profileChanged) {
        const profile = policy.RENDER_PROFILES[current.profileIndex]
        current.renderer.gl.uniform1f(current.renderer.sharpness, profile.sharpness)
        current.appliedProfileIndex = current.profileIndex
    }

    const targetChanged = !current.target
        || current.target.width !== target.width
        || current.target.height !== target.height

    current.target = target
    if (sizeChanged || profileChanged || targetChanged || !current.badge) {
        updateBadge(current, target)
    }
    return true
}

function setProfile(current, nextIndex, reason) {
    const bounded = Math.max(0, Math.min(policy.RENDER_PROFILES.length - 1, nextIndex))
    if (bounded === current.profileIndex) return false

    current.profileIndex = bounded
    current.lastProfileChange = performance.now()
    current.stableSince = current.lastProfileChange
    current.overloadWindows = 0

    if (!applyProfile(current)) return false
    console.info(TAG, 'adaptive profile changed to', policy.RENDER_PROFILES[bounded].name, reason || '')
    return true
}

function positionCanvas(current) {
    const videoRect = current.video.getBoundingClientRect()
    const parentRect = current.parent.getBoundingClientRect()
    if (videoRect.width < 16 || videoRect.height < 16) return false

    const videoAspect = current.video.videoWidth / current.video.videoHeight
    const boxAspect = videoRect.width / videoRect.height
    let cssWidth = videoRect.width
    let cssHeight = videoRect.height

    if (boxAspect > videoAspect) cssWidth = cssHeight * videoAspect
    else cssHeight = cssWidth / videoAspect

    current.canvas.style.left = videoRect.left - parentRect.left
        + (videoRect.width - cssWidth) / 2 + 'px'
    current.canvas.style.top = videoRect.top - parentRect.top
        + (videoRect.height - cssHeight) / 2 + 'px'
    current.canvas.style.width = cssWidth + 'px'
    current.canvas.style.height = cssHeight + 'px'
    return true
}

function renderFrame(current) {
    if (state !== current || !current.video.videoWidth || !current.video.videoHeight) return 0
    if (!applyProfile(current)) {
        removeState()
        return 0
    }

    const video = current.video
    const gl = current.renderer.gl
    if (current.target.width > current.renderer.maxTextureSize
        || current.target.height > current.renderer.maxTextureSize) {
        showTransient(video, 'GPU upscaling unavailable: GPU texture limit')
        removeState()
        return 0
    }

    if (!positionCanvas(current)) return 0

    const started = performance.now()
    try {
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, current.renderer.texture)

        if (current.renderer.uploadedWidth !== video.videoWidth
            || current.renderer.uploadedHeight !== video.videoHeight) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video)
            current.renderer.uploadedWidth = video.videoWidth
            current.renderer.uploadedHeight = video.videoHeight
        } else {
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, video)
        }

        gl.uniform2f(current.renderer.texel, 1 / video.videoWidth, 1 / video.videoHeight)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

        if (current.renderer.firstDraw) {
            const error = gl.getError()
            current.renderer.firstDraw = false
            if (error !== gl.NO_ERROR) throw new Error('WebGL frame upload failed: ' + error)
        }

        if (!current.videoHidden) {
            current.originalOpacity = video.style.opacity
            video.style.opacity = '0.001'
            current.videoHidden = true
            current.canvas.style.visibility = 'visible'
            updateBadge(current, current.target)
            console.info(TAG, profileLabel(current, current.target))
        }

        return performance.now() - started
    } catch (error) {
        console.warn(TAG, 'video frame cannot be sampled; using normal playback', error)
        showTransient(video, 'GPU upscaling unavailable for this video')
        removeState()
        return 0
    }
}

function readDroppedFrames(video) {
    try {
        if (typeof video.getVideoPlaybackQuality === 'function') {
            return Number(video.getVideoPlaybackQuality().droppedVideoFrames) || 0
        }
        return Number(video.webkitDroppedFrameCount) || 0
    } catch (_) {
        return 0
    }
}

function observePerformance(current, now, metadata, renderMs) {
    if (metadata && Number.isFinite(metadata.mediaTime)) {
        if (current.lastMediaTime !== null) {
            const delta = metadata.mediaTime - current.lastMediaTime
            if (delta > 0.008 && delta < 0.2) {
                const sampleFps = 1 / delta
                current.frameRate = current.frameRate
                    ? current.frameRate * 0.8 + sampleFps * 0.2
                    : sampleFps
                current.frameRateSamples++
            }
        }
        current.lastMediaTime = metadata.mediaTime
    }

    if (metadata && Number.isFinite(metadata.presentedFrames)) {
        if (current.lastPresentedFrames !== null && metadata.presentedFrames > current.lastPresentedFrames + 1) {
            current.missedFrames += metadata.presentedFrames - current.lastPresentedFrames - 1
        }
        current.lastPresentedFrames = metadata.presentedFrames
    }

    current.renderMsAverage = current.renderMsAverage
        ? current.renderMsAverage * 0.85 + renderMs * 0.15
        : renderMs

    if (current.frameRateSamples >= 8 && !current.frameRateProfileChosen
        && now - current.lastProfileChange > 2500) {
        const initialIndex = policy.getInitialProfileIndex(current.frameRate)
        current.frameRateProfileChosen = true
        setProfile(current, initialIndex, 'source ' + Math.round(current.frameRate) + ' fps')
    }

    if (now - current.lastPerfCheck < PERF_CHECK_MS) return

    const droppedNow = readDroppedFrames(current.video)
    const droppedDelta = Math.max(0, droppedNow - current.lastDroppedFrames)
    const elapsed = Math.max(1, now - current.lastPerfCheck)
    const frameBudgetMs = 1000 / (current.frameRate || 30)
    const stats = {
        droppedFrames: droppedDelta,
        missedFrames: current.missedFrames,
        renderMs: current.renderMsAverage,
        frameBudgetMs
    }

    current.lastDroppedFrames = droppedNow
    current.lastPerfCheck = now
    current.missedFrames = 0

    if (policy.shouldDowngrade(stats)) {
        current.overloadWindows++
        current.stableSince = now

        if (current.profileIndex < policy.RENDER_PROFILES.length - 1) {
            setProfile(current, policy.nextProfileIndex(current.profileIndex, 1),
                'reducing GPU load after playback pressure')
        } else if (current.overloadWindows >= 2) {
            disabledVideo = current.video
            showTransient(current.video, 'GPU upscaling paused to protect smooth playback')
            removeState()
        }
        return
    }

    if (now - current.stableSince >= STABLE_UPGRADE_MS && policy.shouldUpgrade({
        stableMs: now - current.stableSince,
        droppedFrames: droppedDelta,
        missedFrames: stats.missedFrames,
        renderMs: current.renderMsAverage,
        frameBudgetMs
    })) {
        if (current.profileIndex > 0) {
            setProfile(current, policy.nextProfileIndex(current.profileIndex, -1),
                'playback stable; restoring detail')
        }
    }
}

function schedule(current) {
    if (state !== current || current.video.paused || current.video.ended) return

    if (typeof current.video.requestVideoFrameCallback === 'function') {
        current.videoFrameCallback = current.video.requestVideoFrameCallback((now, metadata) => {
            if (state !== current) return
            const renderMs = renderFrame(current)
            if (state === current) observePerformance(current, now, metadata, renderMs)
            schedule(current)
        })
        return
    }

    current.raf = requestAnimationFrame(() => {
        if (state !== current) return
        if (current.video.currentTime !== current.lastTime) {
            current.lastTime = current.video.currentTime
            const renderMs = renderFrame(current)
            observePerformance(current, performance.now(), null, renderMs)
        }
        schedule(current)
    })
}

function startVideo(video, display) {
    if (!video || state?.video === video || !video.isConnected) return
    removeState()

    if (video.mediaKeys || video.webkitKeys) {
        showTransient(video, 'GPU upscaling skipped: protected video')
        return
    }

    const parent = findVideoContainer(video)
    if (!parent) return

    const canvas = document.createElement('canvas')
    canvas.className = 'vt-gpu-upscaler-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText = [
        'position:absolute',
        'display:block',
        'visibility:hidden',
        'pointer-events:none',
        'z-index:2147483646',
        'max-width:none',
        'max-height:none'
    ].join(';')

    const parentPosition = getComputedStyle(parent).position
    const originalParentPosition = parent.style.position
    if (parentPosition === 'static') parent.style.position = 'relative'
    parent.appendChild(canvas)

    let renderer
    try {
        renderer = makeRenderer(canvas)
    } catch (error) {
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas)
        if (parentPosition === 'static') parent.style.position = originalParentPosition
        showTransient(video, 'GPU upscaling unavailable: ' + (error.message || 'WebGL setup failed'))
        console.warn(TAG, 'could not initialize WebGL; normal playback retained', error)
        return
    }

    const now = performance.now()
    const current = {
        video,
        parent,
        canvas,
        renderer,
        display,
        profileIndex: 1,
        originalOpacity: video.style.opacity,
        originalParentPosition,
        restoreParentPosition: parentPosition === 'static',
        videoHidden: false,
        lastTime: -1,
        raf: 0,
        videoFrameCallback: 0,
        resizeObserver: null,
        badge: null,
        target: null,
        appliedProfileIndex: null,
        badgeText: '',
        lastMediaTime: null,
        lastPresentedFrames: null,
        lastDroppedFrames: readDroppedFrames(video),
        lastPerfCheck: now,
        lastProfileChange: now,
        stableSince: now,
        frameRate: 0,
        frameRateSamples: 0,
        frameRateProfileChosen: false,
        renderMsAverage: 0,
        missedFrames: 0,
        overloadWindows: 0,
        onPlay: null,
        onPause: null,
        onSeeked: null,
        onLoadedData: null,
        onEmptied: null
    }
    state = current
    applyProfile(current)

    current.onPlay = () => {
        renderFrame(current)
        schedule(current)
    }
    current.onPause = () => renderFrame(current)
    current.onSeeked = () => renderFrame(current)
    current.onLoadedData = () => {
        current.renderer.uploadedWidth = 0
        current.renderer.uploadedHeight = 0
        renderFrame(current)
    }
    current.onEmptied = () => removeState()

    video.addEventListener('play', current.onPlay)
    video.addEventListener('pause', current.onPause)
    video.addEventListener('seeked', current.onSeeked)
    video.addEventListener('loadeddata', current.onLoadedData)
    video.addEventListener('emptied', current.onEmptied)

    if (typeof ResizeObserver === 'function') {
        current.resizeObserver = new ResizeObserver(() => renderFrame(current))
        current.resizeObserver.observe(video)
        current.resizeObserver.observe(parent)
    }

    if (video.readyState >= 2) renderFrame(current)
    if (!video.paused) schedule(current)
}

function retryOutputMode(video, display) {
    if (retryTimer) return
    if (modeRetryCount < 6 && display?.supported4k) {
        modeRetryCount++
        retryTimer = setTimeout(() => {
            retryTimer = null
            queueSync()
        }, 1000)
        return
    }

    const message = display?.supported4k
        ? '4K mode request not applied · Android output ' + display.width + '×' + display.height
        : 'No 4K output mode reported · Android output ' + display?.width + '×' + display?.height
    showTransient(video, message)
}

function scan() {
    if (!configManager.get().gpu_upscaling) {
        removeState()
        return
    }

    const video = findVideo()
    if (!video) {
        removeState()
        return
    }

    if (disabledVideo && disabledVideo !== video) disabledVideo = null
    if (disabledVideo === video) return

    const display = displayInfo()
    if (!display) {
        showTransient(video, 'GPU upscaling unavailable: display information missing')
        return
    }

    if (!policy.shouldEnable(configManager.get(), display.width, display.height)) {
        retryOutputMode(video, display)
        return
    }

    modeRetryCount = 0
    if (video.readyState >= 2) startVideo(video, display)
    else if (state?.video !== video) {
        video.addEventListener('loadeddata', () => {
            if (configManager.get().gpu_upscaling) queueSync()
        }, { once: true })
    }
}

function queueSync() {
    if (syncQueued) return
    syncQueued = true
    setTimeout(() => {
        syncQueued = false
        scan()
    }, 0)
}

function syncSetting() {
    const enabled = !!configManager.get().gpu_upscaling
    disabledVideo = null
    request4kMode(enabled)
    modeRetryCount = 0
    if (retryTimer) {
        clearTimeout(retryTimer)
        retryTimer = null
    }
    queueSync()
    if (enabled) {
        setTimeout(queueSync, 1200)
        setTimeout(queueSync, 3000)
    }
}

module.exports = () => {
    ipcRenderer.on('config-update', syncSetting)

    if (typeof MutationObserver === 'function') {
        const observer = new MutationObserver(queueSync)
        observer.observe(document.documentElement, { childList: true, subtree: true })
    }

    document.addEventListener('loadeddata', (event) => {
        if (event.target && event.target.tagName === 'VIDEO' && configManager.get().gpu_upscaling) queueSync()
    }, true)
    document.addEventListener('emptied', (event) => {
        if (event.target && event.target.tagName === 'VIDEO' && state?.video === event.target) removeState()
    }, true)

    window.addEventListener('resize', queueSync)
    document.addEventListener('fullscreenchange', queueSync)

    syncSetting()
}
