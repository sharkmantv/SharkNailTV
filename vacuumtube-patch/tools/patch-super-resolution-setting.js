const fs = require('node:fs')

const file = process.argv[2]
if (!file) throw new Error('Usage: node patch-super-resolution-setting.js <upstream schema.js>')

let source = fs.readFileSync(file, 'utf8')
const legacyPattern = /^(\s*)\{ type: 'toggle', key: 'remove_super_resolution' \},$/gm
const behaviorPattern = /^(\s*)\{ type: 'toggle', key: 'default_guest_mode' \},$/gm
const newRow = "{ type: 'toggle', key: 'allow_2160p_ai', title: 'Allow 2160p AI Upscaling', description: 'Allows YouTube to offer its AI-upscaled 2160p quality for eligible videos when available. It does not create a 2160p stream if YouTube does not supply one. Higher quality uses more bandwidth and decoding power; reopen the video after changing.' },"

if (source.includes("key: 'allow_2160p_ai'")) {
    console.log('2160p AI Upscaling setting is already present')
    process.exit(0)
}

const legacyMatches = [...source.matchAll(legacyPattern)]
const behaviorMatches = [...source.matchAll(behaviorPattern)]
if (legacyMatches.length !== 1 || behaviorMatches.length !== 1) {
    throw new Error('Expected exactly one legacy Super Resolution row and one General > Behavior default_guest_mode row')
}

source = source.replace(legacyPattern, '')
source = source.replace(behaviorPattern, (_match, indent) =>
    indent + "{ type: 'toggle', key: 'default_guest_mode' },\n" + indent + newRow
)

fs.writeFileSync(file, source)
console.log('Moved Allow 2160p AI Upscaling into General > Behavior')
