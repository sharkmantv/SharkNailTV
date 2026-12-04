const fs = require('node:fs')

function enableFilterDefaults(source) {
    const start = source.indexOf('const defaults = {')
    if (start < 0) throw new Error('Could not find the defaults object in src/config.js')
    const end = source.indexOf('\n}', start)
    if (end < 0) throw new Error('Could not find the end of the defaults object')

    let block = source.slice(start, end + 2)
    const keys = [
        'adblock', 'sponsorblock',
        'sponsorblock_skip_sponsor', 'sponsorblock_skip_selfpromo',
        'sponsorblock_skip_interaction', 'sponsorblock_skip_intro',
        'sponsorblock_skip_outro', 'sponsorblock_skip_preview',
        'sponsorblock_skip_hook', 'sponsorblock_skip_filler'
    ]

    for (const key of keys) {
        const pattern = new RegExp('(^[\\t ]*' + key + ':\\s*)(?:true|false)(\\s*,)', 'm')
        if (!pattern.test(block)) throw new Error('Missing filter default: ' + key)
        block = block.replace(pattern, '$1true$2')
    }

    return source.slice(0, start) + block + source.slice(end + 2)
}

if (require.main === module) {
    const file = process.argv[2]
    if (!file) throw new Error('Usage: node enable-filter-defaults.js path/to/src/config.js')
    const source = fs.readFileSync(file, 'utf8')
    fs.writeFileSync(file, enableFilterDefaults(source))
    console.log('AdBlock, SponsorBlock and all SponsorBlock categories default to ON')
}

module.exports = { enableFilterDefaults }
