package app.spliz.util;

public final class MaskingUtils {

    private MaskingUtils() {
    }

    public static String maskMobile(String mobile) {
        if (mobile == null || mobile.isBlank()) {
            return "";
        }
        String clean = mobile.trim();
        if (clean.length() <= 6) {
            return clean.substring(0, Math.min(1, clean.length())) + "****";
        }
        String prefix = clean.substring(0, 3);
        String suffix = clean.substring(clean.length() - 4);
        int middleLength = Math.max(clean.length() - 7, 4);
        return prefix + "*".repeat(middleLength) + suffix;
    }

    public static String maskUpi(String upiId) {
        if (upiId == null || upiId.isBlank()) {
            return "";
        }
        int atIndex = upiId.indexOf('@');
        if (atIndex <= 0) {
            return upiId.length() <= 3 ? "***" : upiId.substring(0, 3) + "***";
        }
        String handle = upiId.substring(0, atIndex);
        String vpa = upiId.substring(atIndex);
        if (handle.length() <= 2) {
            return handle.charAt(0) + "***" + vpa;
        }
        String prefix = handle.substring(0, Math.min(3, handle.length()));
        return prefix + "***" + vpa;
    }
}
