// YouTube marks its AI-upscaled quality variants as "Super Resolution".
// Keep them out of the response unless the user explicitly enables 2160p AI upscaling.

const jsonMod = require('../util/jsonModifiers')
const configManager = require('../config')
const policy = require('../util/superResolutionPolicy')
const config = configManager.get()

module.exports = () => {
    jsonMod.addModifier((json) => {
        if (!json?.streamingData?.adaptiveFormats) return json;
        if (!policy.shouldRemoveSuperResolution(config)) return json;

        json.streamingData.adaptiveFormats = json.streamingData.adaptiveFormats.filter(
            (format) => format.xtags !== 'CgcKAnNyEgEx'
        )

        return json;
    })
}
