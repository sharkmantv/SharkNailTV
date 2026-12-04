const fs = require('node:fs')

const file = process.argv[2]
if (!file) throw new Error('Usage: node patch-super-resolution-setting.js <upstream schema.js>')

const source = fs.readFileSync(file, 'utf8')
const qualityRow = /^(\s*)\{ type: 'toggle', key: 'remove_super_resolution' \},$/gm
const rows = [
    "{ type: 'toggle', key: 'allow_2160p_ai', title: 'Allow YouTube Super Resolution', description: 'Allows YouTube-provided enhanced renditions when available. It does not create a 2160p stream.' },",
    "{ type: 'toggle', key: 'gpu_upscaling', title: 'GPU Upscaling (4K Output)', description: 'Uses the device GPU to scale and sharpen video for a 4K display. Experimental; requires a 4K display and may increase GPU load. The YouTube quality menu continues to show the source stream resolution.' },"
]

if (source.includes("key: 'gpu_upscaling'")) {
    console.log('GPU Upscaling setting is already present')
    process.exit(0)
}

const matches = [...source.matchAll(qualityRow)]
if (matches.length !== 1) {
    throw new Error('Expected exactly one legacy Remove Super Resolution row in Playback > Quality; found ' + matches.length)
}

const patched = source.replace(qualityRow, (_match, indent) =>
    rows.map((row) => indent + row).join('\n')
)
fs.writeFileSync(file, patched)
console.log('Added YouTube Super Resolution and GPU Upscaling to Playback > Quality')
