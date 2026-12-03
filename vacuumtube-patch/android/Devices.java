package io.github.cheapearth9.vacuumtube;

import android.app.ActivityManager;
import android.content.Context;
import android.media.MediaCodecInfo;
import android.media.MediaCodecList;
import android.os.Build;

import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Looks at what the device can do, so that weak TVs and boxes get sensible defaults. */
final class Devices {
    static final String VP9 = "video/x-vnd.on2.vp9";
    static final String AV1 = "video/av01";

    private static final Map<String, Boolean> FORMAT_SUPPORT_CACHE = new ConcurrentHashMap<>();

    private Devices() {}

    /**
     * Checks whether an Android decoder can handle a particular video format.
     * Hardware decoders are preferred. Software decoding is only allowed for
     * low-resolution, 30 fps portrait video to avoid selecting formats that
     * commonly stall on Android TV devices.
     */
    static boolean supportsVideoFormat(String mime, int width, int height, double frameRate) {
        if (mime == null || mime.isEmpty() || width <= 0 || height <= 0
                || width > 7680 || height > 4320 || !Double.isFinite(frameRate)
                || frameRate <= 0 || frameRate > 120) {
            return false;
        }

        String key = mime.toLowerCase(Locale.US) + ":" + width + "x" + height + "@" + frameRate;
        Boolean cached = FORMAT_SUPPORT_CACHE.get(key);
        if (cached != null) return cached;

        boolean supported = checkVideoFormat(mime, width, height, frameRate);
        FORMAT_SUPPORT_CACHE.put(key, supported);
        return supported;
    }

    private static boolean checkVideoFormat(String mime, int width, int height, double frameRate) {
        boolean softwareSupported = false;

        try {
            for (MediaCodecInfo info : new MediaCodecList(MediaCodecList.REGULAR_CODECS).getCodecInfos()) {
                if (info.isEncoder()) continue;

                for (String type : info.getSupportedTypes()) {
                    if (!type.equalsIgnoreCase(mime)) continue;

                    try {
                        MediaCodecInfo.CodecCapabilities capabilities = info.getCapabilitiesForType(type);
                        MediaCodecInfo.VideoCapabilities video = capabilities.getVideoCapabilities();
                        if (video == null) continue;

                        boolean sizeAndRateSupported = supportsSizeAndRate(video, width, height, frameRate);
                        if (!sizeAndRateSupported) continue;

                        if (isHardware(info)) return true;
                        softwareSupported = true;
                    } catch (Exception ignored) {
                        // Ignore a broken codec entry and continue checking other decoders.
                    }
                }
            }
        } catch (Exception ignored) {
            return false;
        }

        // Software-only fallback is deliberately conservative: up to 720p30.
        return softwareSupported && ((long) width * (long) height) <= (1280L * 720L)
                && frameRate <= 30.0;
    }

    private static boolean supportsSizeAndRate(MediaCodecInfo.VideoCapabilities video,
                                               int width, int height, double frameRate) {
        try {
            if (video.areSizeAndRateSupported(width, height, frameRate)) return true;
        } catch (IllegalArgumentException ignored) {
        }

        // Some Android TV codecs report their limits in landscape orientation,
        // even when the same decoder can rotate portrait video.
        try {
            return video.areSizeAndRateSupported(height, width, frameRate);
        } catch (IllegalArgumentException ignored) {
            return false;
        }
    }

    private static boolean isHardware(MediaCodecInfo info) {
        if (Build.VERSION.SDK_INT >= 29) return info.isHardwareAccelerated();

        String name = info.getName().toLowerCase(Locale.US);
        return !(name.startsWith("omx.google.") || name.startsWith("c2.android.")
                || name.contains(".sw.") || name.endsWith(".sw"));
    }

    /** True if the device has a hardware (not software) video decoder for the mime type. */
    static boolean hasHardwareDecoder(String mime) {
        try {
            for (MediaCodecInfo info : new MediaCodecList(MediaCodecList.REGULAR_CODECS).getCodecInfos()) {
                if (info.isEncoder()) continue;

                for (String type : info.getSupportedTypes()) {
                    if (type.equalsIgnoreCase(mime) && isHardware(info)) return true;
                }
            }
        } catch (Exception ignored) {
            // some boxes have broken codec lists, treat that as "no"
        }

        return false;
    }

    private static boolean isHardware(MediaCodecInfo info) {
        if (Build.VERSION.SDK_INT >= 29) return info.isHardwareAccelerated();

        String name = info.getName().toLowerCase(Locale.US);
        return !(name.startsWith("omx.google.") || name.startsWith("c2.android.") || name.contains(".sw.") || name.endsWith(".sw"));
    }

    /** Old or small devices: they get VacuumTube's "low memory mode", which makes youtube's interface lighter. */
    static boolean isLowEnd(Context context) {
        if (Build.VERSION.SDK_INT < 24) return true;

        ActivityManager manager = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
        if (manager == null) return false;
        if (manager.isLowRamDevice()) return true;

        ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
        manager.getMemoryInfo(memory);
        return memory.totalMem > 0 && memory.totalMem < 1_600_000_000L; // 1 GB class
    }
}
