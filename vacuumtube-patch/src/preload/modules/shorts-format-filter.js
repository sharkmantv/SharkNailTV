// Filter YouTube's actual portrait adaptive formats against Android decoder support.
// Landscape playback is left untouched.

const jsonMod = require('../util/jsonModifiers')
const policy = require('../util/shortsCodecPolicy')

module.exports = () => {
    jsonMod.addModifier((json) => {
        if (!json?.streamingData) return json

        for (const key of ['adaptiveFormats', 'formats']) {
            const formats = json.streamingData[key]
            if (!Array.isArray(formats)) continue

            const filtered = policy.filterPortraitAdaptiveFormats(
                formats,
                window.AndroidBridge
            )

            if (filtered.length > 0 && filtered.length < formats.length) {
                json.streamingData[key] = filtered
                console.info(
                    '[VacuumTube] filtered unsupported/heavy portrait formats',
                    formats.length - filtered.length
                )
            }
        }

        return json
    })
}
