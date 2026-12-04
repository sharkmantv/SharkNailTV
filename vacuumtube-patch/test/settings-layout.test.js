const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const cssPath = path.join(__dirname, '..', 'src', 'preload', 'modules', 'settings', 'style.css')
const css = fs.readFileSync(cssPath, 'utf8')
const root = css.match(/#vt-settings-overlay-root\\s*\\{([\\s\\S]*?)\\n\\}/)
const container = css.match(/\\.vt-settings-container\\s*\\{([\\s\\S]*?)\\n\\}/)

test('settings overlay always defines a valid default zoom on its root', () => {
    assert.ok(root, 'settings root rule must exist')
    assert.match(root[1], /--vt-zoom:\\s*1\\s*;/)
})

test('settings container inherits zoom and keeps its viewport dimensions valid', () => {
    assert.ok(container, 'settings container rule must exist')
    assert.doesNotMatch(container[1], /--vt-zoom\\s*:/, 'container must inherit the root value so TV media-query overrides work')
    assert.match(container[1], /zoom:\\s*var\\(--vt-zoom\\)/)
    assert.match(container[1], /width:\\s*min\\(1100px,\\s*calc\\(90vw\\s*\\/\\s*var\\(--vt-zoom\\)\\)\\)/)
    assert.match(container[1], /height:\\s*min\\(760px,\\s*calc\\(86vh\\s*\\/\\s*var\\(--vt-zoom\\)\\)\\)/)
})

test('large-screen zoom overrides remain attached to the root', () => {
    assert.match(css, /@media\\s*\\(min-width:\\s*1281px\\)\\s*\\{\\s*#vt-settings-overlay-root\\s*\\{\\s*--vt-zoom:\\s*1\\.5;/)
    assert.match(css, /@media\\s*\\(min-width:\\s*1900px\\)\\s*\\{\\s*#vt-settings-overlay-root\\s*\\{\\s*--vt-zoom:\\s*1\\.8;/)
    assert.match(css, /@media\\s*\\(min-width:\\s*2800px\\)\\s*\\{\\s*#vt-settings-overlay-root\\s*\\{\\s*--vt-zoom:\\s*2\\.8;/)
})
