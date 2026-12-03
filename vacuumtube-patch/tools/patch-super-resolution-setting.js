const fs = require('node:fs')

const file = process.argv[2]
if (!file) throw new Error('Usage: node patch-super-resolution-setting.js <upstream schema.js>')

const source = fs.readFileSync(file, 'utf8')
const rowPattern = /^(\\s*)\\{ type: 'toggle', key: 'remove_super_resolution' \\},$/m
const newRow = "{ type: 'toggle', key: 'allow_2160p_ai', title: 'Allow 2160p AI Upscaling', description: 'Allows YouTube to offer its AI-upscaled 2160p quality for eligible 1080p videos when available. It does not create a 2160p stream if YouTube does not supply one. Higher quality uses more bandwidth and decoding power; reopen the video after changing.' },"

if (source.includes("key: 'allow_2160p_ai'")) {
    console.log('2160p AI Upscaling setting is already present')
    process.exit(0)
}

const matches = [...source.matchAll(new RegExp(rowPattern.source, 'gm'))]
if (matches.length !== 1) {
    throw new Error(`Expected exactly one legacy Super Resolution setting row; found ${matches.length}`)
}

const patched = source.replace(rowPattern, (_match, indent) => indent + newRow)
fs.writeFileSync(file, patched)
console.log('Replaced Remove Super Resolution with Allow 2160p AI Upscaling')
