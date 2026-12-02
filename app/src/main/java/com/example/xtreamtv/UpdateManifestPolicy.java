package com.example.xtreamtv;

import java.util.regex.Pattern;

/** Fail-closed validation for the public OTA manifest and APK asset. */
final class UpdateManifestPolicy {
    private static final Pattern SHA256 = Pattern.compile("sha256:[0-9a-fA-F]{64}");
    private static final Pattern VERSION = Pattern.compile("[0-9]+\\.[0-9]+\\.[0-9]+");
    static final long MAX_APK_BYTES = 150L * 1024L * 1024L;

    private UpdateManifestPolicy() {}

    static boolean isValidSha256Digest(String digest) {
        return digest != null && SHA256.matcher(digest).matches();
    }

    static boolean isExpectedApkAsset(
            String version,
            String name,
            String url,
            long size,
            String digest) {
        if (version == null || !VERSION.matcher(version).matches()) return false;
        if (!"SharkNailTV.apk".equals(name)) return false;
        if (size <= 0 || size > MAX_APK_BYTES) return false;
        if (!isValidSha256Digest(digest)) return false;

        String expected = "https://github.com/sharkmantv/SharkNailTV/releases/download/v"
                + version + "/SharkNailTV.apk";
        return expected.equals(url);
    }
}
