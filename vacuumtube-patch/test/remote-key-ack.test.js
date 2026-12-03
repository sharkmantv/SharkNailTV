const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')

const javaPath = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'java', 'io', 'github', 'cheapearth9', 'vacuumtube', 'MainActivity.java')
const java = fs.readFileSync(javaPath, 'utf8')
const block = java.match(/REMOTE_KEY_ACK_SCRIPT\s*=([\s\S]*?);\s*private static final String REMOTE_KEY_ACK_TAG/)
assert.ok(block, 'REMOTE_KEY_ACK_SCRIPT must exist in MainActivity.java')
const script = [...block[1].matchAll(/"((?:\\.|[^"\\])*)"/g)]
  .map(match => JSON.parse('"' + match[1] + '"'))
  .join('')

function createHarness() {
  const listeners = {}
  const acknowledgements = []
  const document = {
    addEventListener(type, listener, capture) {
      assert.equal(capture, true)
      listeners[type] = listener
    }
  }
  const window = {
    AndroidBridge: {
      ackRemoteKey(sequence) { acknowledgements.push(sequence) }
    }
  }
  vm.runInNewContext(script, { window, document })
  return { window, listeners, acknowledgements }
}

test('trusted DPAD events acknowledge the matching native sequence', () => {
  const h = createHarness()
  h.window.__vtEnqueueRemoteKey(12, 'keydown', 'ArrowUp')
  h.listeners.keydown({ isTrusted: true, type: 'keydown', key: 'Unidentified', keyCode: 19, which: 19 })
  assert.deepEqual(h.acknowledgements, [12])
})

test('synthetic events cannot acknowledge a native key', () => {
  const h = createHarness()
  h.window.__vtEnqueueRemoteKey(13, 'keyup', 'ArrowRight')
  h.listeners.keyup({ isTrusted: false, type: 'keyup', key: 'ArrowRight', keyCode: 22, which: 22 })
  assert.deepEqual(h.acknowledgements, [])
  h.listeners.keyup({ isTrusted: true, type: 'keyup', key: 'ArrowRight', keyCode: 22, which: 22 })
  assert.deepEqual(h.acknowledgements, [13])
})

test('unmatched keys and cancelled sequences are ignored', () => {
  const h = createHarness()
  h.window.__vtEnqueueRemoteKey(14, 'keydown', 'ArrowDown')
  h.listeners.keydown({ isTrusted: true, type: 'keydown', key: 'Enter', keyCode: 13, which: 13 })
  assert.deepEqual(h.acknowledgements, [])
  h.window.__vtCancelRemoteKey(14)
  h.listeners.keydown({ isTrusted: true, type: 'keydown', key: 'ArrowDown', keyCode: 20, which: 20 })
  assert.deepEqual(h.acknowledgements, [])
})

test('keypad enter is normalized to the Android TV select key', () => {
  const h = createHarness()
  h.window.__vtEnqueueRemoteKey(15, 'keydown', 'Enter')
  h.listeners.keydown({ isTrusted: true, type: 'keydown', key: 'NumpadEnter', keyCode: 160, which: 160 })
  assert.deepEqual(h.acknowledgements, [15])
})

test('a trusted DOM acknowledgement cancels the queued Android fallback', () => {
  assert.match(java, /pendingRemoteKeyFallbacks\.remove\(sequence\)/)
  assert.match(java, /handler\.removeCallbacks\(fallback\)/)
  assert.match(java, /pendingRemoteKeyFallbacks\.put\(sequence, fallback\)/)
  assert.match(java, /REMOTE_KEY_FALLBACK_DELAY_MS = 350/)
  assert.doesNotMatch(java, /acknowledgedRemoteKeys/)
})
