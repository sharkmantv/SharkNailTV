const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

test('only AdBlock and SponsorBlock defaults are forced on', () => {
    const source = fs.readFileSync(path.join(__dirname, '../src/config.js'), 'utf8')
    const start = source.indexOf('const defaults = {')
    const end = source.indexOf('\n}', start)
    const defaults = source.slice(start, end + 2)

    for (const key of [
        'adblock', 'sponsorblock',
        'sponsorblock_skip_sponsor', 'sponsorblock_skip_selfpromo',
        'sponsorblock_skip_interaction', 'sponsorblock_skip_intro',
        'sponsorblock_skip_outro', 'sponsorblock_skip_preview',
        'sponsorblock_skip_hook', 'sponsorblock_skip_filler'
    ]) {
        assert.match(defaults, new RegExp('^[\\t ]*' + key + ': true,', 'm'), key)
    }
    assert.match(defaults, /^[\\t ]*h264ify: false,/m)
})
