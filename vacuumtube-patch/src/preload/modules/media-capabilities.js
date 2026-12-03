//makes MediaSource.isTypeSupported behave like cobalt's
//Chromium ignores Cobalt's extra MIME parameters, so the player can otherwise
//assume support for frame sizes/rates that the Android decoder cannot sustain.

const policy = require('../util/shortsCodecPolicy')

const checks = {
    width: (value) => Number(value) > 0 && Number(value) <= 7680,
    height: (value) => Number(value) > 0 && Number(value) <= 4320,
    framerate: (value) => Number(value) > 0 && Number(value) <= 120,
    bitrate: (value) => Number(value) > 0 && Number(value) <= 200000000,
    eotf: (value) => value === 'bt709' || ((value === 'smpte2084' || value === 'arib-std-b67') && isHdrDisplay()),
    channels: (value) => Number(value) > 0 && Number(value) <= 8,
    cryptoblockformat: (value) => value === 'subsample',
    'decode-to-texture': (value) => value === 'true' || value === 'false'
}

function isHdrDisplay() {
    return window.matchMedia('(dynamic-range: high)').matches;
}

function isHdrCodec(codec) {
    let parts = codec.split('.')
    let transfer = parts[0] === 'vp09' ? parts[6] : (parts[0] === 'av01' ? parts[7] : undefined)
    return transfer === '16' || transfer === '18';
}

module.exports = () => {
    const isTypeSupported = MediaSource.isTypeSupported.bind(MediaSource)

    MediaSource.isTypeSupported = function (type) {
        let [ mimeType, ...params ] = String(type).split(';').map(p => p.trim())
        let kept = [ mimeType ]
        let values = {}

        for (let param of params) {
            let [ key, ...rest ] = param.split('=')
            key = key.trim().toLowerCase()
            let value = rest.join('=').trim().replace(/^"|"$/g, '')
            values[key] = value

            if (key === 'codecs') {
                if (value.split(',').some(c => isHdrCodec(c.trim())) && !isHdrDisplay()) return false;
                kept.push(param)
            } else if (checks[key]) {
                if (!checks[key](value)) return false;
            } else {
                kept.push(param)
            }
        }

        // Apply native decoder limits only to portrait streams (Shorts). Normal
        // landscape video keeps the existing Cobalt-compatible quality path.
        const format = policy.getPortraitVideoFormat(String(type))
        if (format && !policy.isPortraitFormatSupported(window.AndroidBridge, format)) {
            return false;
        }

        return isTypeSupported(kept.join('; '));
    }
}
