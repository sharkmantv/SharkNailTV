const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const { EventEmitter } = require('node:events')

const inputPath = path.join(__dirname, '..', 'src', 'preload', 'modules', 'settings', 'input.js')
const source = fs.readFileSync(inputPath, 'utf8')

function createHarness() {
    const controller = new EventEmitter()
    const listeners = {}
    let now = 0
    const moves = []
    let activations = 0
    const actions = {
        isOpen: () => true,
        toggle: () => {},
        close: () => {},
        back: () => {},
        move: (direction) => moves.push(direction),
        activate: () => { activations++ }
    }

    const document = {
        addEventListener(type, listener) {
            (listeners[type] ||= []).push(listener)
        }
    }
    const sandbox = {
        module: { exports: {} },
        require(id) {
            if (id === '../../util/controller') return controller
            throw new Error('Unexpected dependency: ' + id)
        },
        document,
        Date: { now: () => now },
        String
    }

    vm.runInNewContext(source, sandbox, { filename: inputPath })
    const api = sandbox.module.exports
    const markOpened = api.listen(actions).markOpened
    markOpened()
    now = 200

    function keydown(key, keyCode = 0) {
        const event = {
            key,
            keyCode,
            which: keyCode,
            ctrlKey: false,
            preventDefault() {},
            stopPropagation() {},
            stopImmediatePropagation() {}
        }
        for (const listener of listeners.keydown || []) listener(event)
    }

    return { controller, listeners, moves, activations, keydown }
}

test('one controller direction is routed through the shared keyboard path only once', () => {
    const h = createHarness()

    // Raw controller events are handled by controller-support.js, which emits
    // one DOM key event. The settings overlay must not also move directly.
    h.controller.emit('down', { code: 32781 })
    assert.deepEqual(h.moves, [])

    h.keydown('ArrowDown', 20)
    assert.deepEqual(h.moves, ['down'])
})

test('one native keydown moves focus exactly one item', () => {
    const h = createHarness()
    h.keydown('ArrowDown', 20)
    assert.equal(h.moves.length, 1)
    assert.equal(h.moves[0], 'down')
})
