package com.example.xtreamtv;

final class UpdateManifestPolicyTest {
    public static void main(String[] args) {
        String digest = "sha256:" + "a".repeat(64);
        String url = "https://github.com/sharkmantv/SharkNailTV/releases/download/v5.4.1/SharkNailTV.apk";

        assert UpdateManifestPolicy.isValidSha256Digest(digest);
        assert UpdateManifestPolicy.isValidSha256Digest("sha256:" + "A".repeat(64));
        assert !UpdateManifestPolicy.isValidSha256Digest(null);
        assert !UpdateManifestPolicy.isValidSha256Digest("");
        assert !UpdateManifestPolicy.isValidSha256Digest("sha1:" + "a".repeat(64));
        assert !UpdateManifestPolicy.isValidSha256Digest("sha256:" + "a".repeat(63));
        assert !UpdateManifestPolicy.isValidSha256Digest("sha256:" + "g".repeat(64));

        assert UpdateManifestPolicy.isExpectedApkAsset("5.4.1", "SharkNailTV.apk", url, 1024, digest);
        assert !UpdateManifestPolicy.isExpectedApkAsset("5.4", "SharkNailTV.apk", url, 1024, digest);
        assert !UpdateManifestPolicy.isExpectedApkAsset("5.4.1", "other.apk", url, 1024, digest);
        assert !UpdateManifestPolicy.isExpectedApkAsset("5.4.1", "SharkNailTV.apk", "http://github.com/sharkmantv/SharkNailTV/releases/download/v5.4.1/SharkNailTV.apk", 1024, digest);
        assert !UpdateManifestPolicy.isExpectedApkAsset("5.4.1", "SharkNailTV.apk", "https://attacker.invalid/SharkNailTV.apk", 1024, digest);
        assert !UpdateManifestPolicy.isExpectedApkAsset("5.4.1", "SharkNailTV.apk", url, 0, digest);
        assert !UpdateManifestPolicy.isExpectedApkAsset("5.4.1", "SharkNailTV.apk", url, UpdateManifestPolicy.MAX_APK_BYTES + 1, digest);
        assert !UpdateManifestPolicy.isExpectedApkAsset("5.4.1", "SharkNailTV.apk", url, 1024, "");

        System.out.println("OTA manifest policy tests passed");
    }
}
