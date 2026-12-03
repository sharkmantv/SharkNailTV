// Device-side 4K output upscaler for YouTube HTML5 video.
// Uses GPU bicubic resampling plus conservative edge-aware sharpening.
// This is not neural-network AI reconstruction and does not change YouTube's source quality.
// If WebGL cannot sample the video, the original video is restored unchanged.

const configManager = require('../config')
const { ipcRenderer } = require('electron')
const policy = require('../util/gpuUpscalerPolicy')

const TAG = '[VacuumTube GPU Upscaling]'
const MAX_OUTPUT_WIDTH = 3840
const MAX_OUTPUT_HEIGHT = 2160
const SHARPNESS = 0.42

let state = null
let observer = null
let syncQueued = false
let lastRequestedMode = null
let modeRetryCount = 0
let retryTimer = null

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
    'vec4 cubicWeights(float t) {',
    '  float t2 = t * t;',
    '  float t3 = t2 * t;',
    '  return vec4(',
    '    -0.5 * t + t2 - 0.5 * t3,',
    '    1.0 - 2.5 * t2 + 1.5 * t3,',
    '    0.5 * t + 2.0 * t2 - 1.5 * t3,',
    '    -0.5 * t2 + 0.5 * t3',
    '  );',
    '}',
    'vec3 bicubicSample(vec2 uv) {',
    '  vec2 pixel = uv / u_texel - 0.5;',
    '  vec2 base = floor(pixel);',
    '  vec2 f = fract(pixel);',
    '  vec4 wx = cubicWeights(f.x);',
    '  vec4 wy = cubicWeights(f.y);',
    '  float x0 = wx.x + wx.y;',
    '  float x1 = wx.z + wx.w;',
    '  float y0 = wy.x + wy.y;',
    '  float y1 = wy.z + wy.w;',
    '  float fx0 = wx.y / max(x0, 0.0001);',
    '  float fx1 = wx.w / max(x1, 0.0001);',
    '  float fy0 = wy.y / max(y0, 0.0001);',
    '  float fy1 = wy.w / max(y1, 0.0001);',
    '  vec2 p00 = (base + vec2(-0.5 + fx0, -0.5 + fy0)) * u_texel;',
    '  vec2 p10 = (base + vec2(1.5 + fx1, -0.5 + fy0)) * u_texel;',
    '  vec2 p01 = (base + vec2(-0.5 + fx0, 1.5 + fy1)) * u_texel;',
    '  vec2 p11 = (base + vec2(1.5 + fx1, 1.5 + fy1)) * u_texel;',
    '  vec3 c00 = texture2D(u_video, p00).rgb;',
    '  vec3 c10 = texture2D(u_video, p10).rgb;',
    '  vec3 c01 = texture2D(u_video, p01).rgb;',
    '  vec3 c11 = texture2D(u_video, p11).rgb;',
    '  return c00 * x0 * y0 + c10 * x1 * y0 + c01 * x0 * y1 + c11 * x1 * y1;',
    '}',
    'void main() {',
    '  vec3 cubic = bicubicSample(v_uv);',
    '  vec3 center = texture2D(u_video, v_uv).rgb;',
    '  vec3 north = texture2D(u_video, v_uv + vec2(0.0, u_texel.y)).rgb;',
    '  vec3 south = texture2D(u_video, v_uv - vec2(0.0, u_texel.y)).rgb;',
    '  vec3 east = texture2D(u_video, v_uv + vec2(u_texel.x, 0.0)).rgb;',
    '  vec3 west = texture2D(u_video, v_uv - vec2(u_texel.x, 0.0)).rgb;',
    '  vec3 localAverage = (north + south + east + west) * 0.25;',
    '  vec3 detail = center - localAverage;',
    '  float edge = clamp(length(detail) * 4.0, 0.0, 1.0);',
    '  vec3 enhanced = clamp(cubic + detail * u_sharpness * edge, 0.0, 1.0);',
    '  gl_FragColor = vec4(enhanced, 1.0);',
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
    const precision = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)
    const fragmentSource = FRAGMENT_SHADER.replace(
        'precision mediump float;',
        precision && precision.precision > 0 ? 'precision highp float;' : 'precision mediump float;'
    )
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource)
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
    gl.uniform1f(sharpness, SHARPNESS)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)

    return {
        gl, program, texture, texel, sharpness, sampler, buffer,
        uploadedWidth: 0, uploadedHeight: 0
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

function getDisplayTarget(video, display) {
    return policy.getTargetSize(
        video.videoWidth,
        video.videoHeight,
        Math.min(MAX_OUTPUT_WIDTH, Number(display.width)),
        Math.min(MAX_OUTPUT_HEIGHT, Number(display.height))
    )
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
    if (state !== current || !current.video.videoWidth || !current.video.videoHeight) return false

    const video = current.video
    const target = getDisplayTarget(video, current.display)
    if (!target) {
        removeState()
        return false
    }

    const gl = current.renderer.gl
    const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE)
    if (target.width > maxTexture || target.height > maxTexture) {
        showTransient(video, 'GPU upscaling unavailable: GPU texture limit')
        removeState()
        return false
    }

    if (current.canvas.width !== target.width || current.canvas.height !== target.height) {
        current.canvas.width = target.width
        current.canvas.height = target.height
        gl.viewport(0, 0, target.width, target.height)
        current.renderer.uploadedWidth = 0
        current.renderer.uploadedHeight = 0
    }

    if (!positionCanvas(current)) return false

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

        const error = gl.getError()
        if (error !== gl.NO_ERROR) throw new Error('WebGL frame upload failed: ' + error)

        if (!current.videoHidden) {
            current.originalOpacity = video.style.opacity
            video.style.opacity = '0.001'
            current.videoHidden = true
            current.canvas.style.visibility = 'visible'
            current.badge = setBadge(
                current.parent,
                '4K GPU ACTIVE  ·  ' + video.videoWidth + '×' + video.videoHeight
                    + ' → ' + target.width + '×' + target.height,
                true,
                true
            )
            console.info(TAG, 'active at', target.width + 'x' + target.height,
                'source', video.videoWidth + 'x' + video.videoHeight)
        }
        return true
    } catch (error) {
        console.warn(TAG, 'video frame cannot be sampled; using normal playback', error)
        showTransient(video, 'GPU upscaling unavailable for this video')
        removeState()
        return false
    }
}

function schedule(current) {
    if (state !== current || current.video.paused || current.video.ended) return

    if (typeof current.video.requestVideoFrameCallback === 'function') {
        current.videoFrameCallback = current.video.requestVideoFrameCallback(() => {
            if (state !== current) return
            renderFrame(current)
            schedule(current)
        })
        return
    }

    current.raf = requestAnimationFrame(() => {
        if (state !== current) return
        if (current.video.currentTime !== current.lastTime) {
            current.lastTime = current.video.currentTime
            renderFrame(current)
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

    const target = getDisplayTarget(video, display)
    if (!target) return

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

    const current = {
        video,
        parent,
        canvas,
        renderer,
        display,
        originalOpacity: video.style.opacity,
        originalParentPosition,
        restoreParentPosition: parentPosition === 'static',
        videoHidden: false,
        lastTime: -1,
        raf: 0,
        videoFrameCallback: 0,
        resizeObserver: null,
        badge: null,
        onPlay: null,
        onPause: null,
        onSeeked: null,
        onLoadedData: null,
        onEmptied: null
    }
    state = current

    current.onPlay = () => {
        renderFrame(current)
        schedule(current)
    }
    current.onPause = () => renderFrame(current)
    current.onSeeked = () => renderFrame(current)
    current.onLoadedData = () => renderFrame(current)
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
        observer = new MutationObserver(queueSync)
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
