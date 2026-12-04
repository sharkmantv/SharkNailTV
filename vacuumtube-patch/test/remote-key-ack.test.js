const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const javaPath = path.join(root, 'android', 'app', 'src', 'main', 'java', 'io', 'github', 'cheapearth9', 'vacuumtube', 'MainActivity.java')
const bridgePath = path.join(root, 'android', 'app', 'src', 'main', 'java', 'io', 'github', 'cheapearth9', 'vacuumtube', 'Bridge.java')
const java = fs.readFileSync(javaPath, 'utf8')
const bridge = fs.readFileSync(bridgePath, 'utf8')

test('DPAD events use one standard Android dispatch path after restoring WebView focus', () => {
    const dispatch = java.match(/public boolean dispatchKeyEvent\(KeyEvent event\) \{([\s\S]*?)\n    \}/)
    assert.ok(dispatch, 'Activity dispatchKeyEvent must exist')
    assert.match(dispatch[1], /webView\.requestFocus\(\)/)
    assert.match(dispatch[1], /return super\.dispatchKeyEvent\(event\)/)
    assert.doesNotMatch(dispatch[1], /webView\.dispatchKeyEvent|evaluateJavascript/)
})

test('delayed synthetic fallback and acknowledgement queue are completely removed', () => {
    assert.doesNotMatch(java, /dispatchRemoteKeyFallback|REMOTE_KEY_ACK_SCRIPT|REMOTE_KEY_ACK_TAG/)
    assert.doesNotMatch(java, /REMOTE_KEY_FALLBACK_DELAY_MS|pendingRemoteKeyFallbacks|remoteKeySequence/)
    assert.doesNotMatch(bridge, /ackRemoteKey/)
})

test('the page is no longer injected with a second remote-key event listener', () => {
    assert.doesNotMatch(java, /REMOTE_KEY_ACK_SCRIPT/)
    assert.doesNotMatch(java, /REMOTE_KEY_ACK_TAG/)
})
