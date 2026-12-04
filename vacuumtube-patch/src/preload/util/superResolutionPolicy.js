/**
 * Controls YouTube's optional AI-upscaled 2160p formats.
 * The feature is opt-in because it increases bandwidth and decoder workload.
 */
function shouldRemoveSuperResolution(config) {
    return config?.allow_2160p_ai !== true;
}

/**
 * Keep the normal display-resolution cap unless the user explicitly enables
 * 2160p AI upscaling. The separate Unlock Resolution option still takes
 * precedence and retains its existing 8K behaviour.
 */
function getVideoContainerSizeOverride(config, maxResolution) {
    if (config?.unlock_resolution === true) return '7680x4320';
    if (config?.allow_2160p_ai === true) return '3840x2160';
    return maxResolution;
}

module.exports = {
    shouldRemoveSuperResolution,
    getVideoContainerSizeOverride
}
