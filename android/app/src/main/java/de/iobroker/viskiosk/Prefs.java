package de.iobroker.viskiosk;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.provider.Settings;

final class Prefs {
    static final int DEFAULT_TIMEOUT_SEC = 120;
    static final int DEFAULT_ZOOM = 100;
    static final int MIN_ZOOM = 50;
    static final int MAX_ZOOM = 200;
    static final int DEFAULT_API_PORT = 8087;
    static final String DEFAULT_HINT_COLOR = "#FFFFFF";

    private static final String FILE = "vis_kiosk";
    private static final String KEY_HOST = "host";
    private static final String KEY_API_PORT = "api_port";
    private static final String KEY_URL = "url";
    private static final String KEY_TIMEOUT = "timeout_sec";
    private static final String KEY_ZOOM = "zoom";
    private static final String KEY_HINT = "hint";
    private static final String KEY_HINT_COLOR = "hint_color";
    private static final String KEY_DEVICE_ID = "device_id";

    private Prefs() {
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    static boolean hasHost(Context context) {
        return !host(context).isEmpty();
    }

    static String deviceId(Context context) {
        SharedPreferences store = prefs(context);
        String stored = store.getString(KEY_DEVICE_ID, "");
        if (stored != null && !stored.trim().isEmpty()) {
            return stored.trim();
        }
        String androidId = Settings.Secure.getString(context.getContentResolver(), Settings.Secure.ANDROID_ID);
        String value = androidId == null ? "" : androidId.trim();
        if (value.isEmpty()) {
            value = java.util.UUID.randomUUID().toString().replace("-", "");
        }
        value = value.replaceAll("[^A-Za-z0-9-_]", "_");
        if (value.length() > 64) {
            value = value.substring(0, 64);
        }
        store.edit().putString(KEY_DEVICE_ID, value).apply();
        return value;
    }

    static String host(Context context) {
        migrateLegacyUrl(context);
        String value = prefs(context).getString(KEY_HOST, "");
        return value == null ? "" : value.trim();
    }

    static int apiPort(Context context) {
        int value = prefs(context).getInt(KEY_API_PORT, DEFAULT_API_PORT);
        if (value < 1 || value > 65535) {
            return DEFAULT_API_PORT;
        }
        return value;
    }

    static String url(Context context) {
        String value = prefs(context).getString(KEY_URL, "");
        return value == null ? "" : value.trim();
    }

    static int timeoutSec(Context context) {
        int value = prefs(context).getInt(KEY_TIMEOUT, DEFAULT_TIMEOUT_SEC);
        if (value < 10) {
            return 10;
        }
        if (value > 3600) {
            return 3600;
        }
        return value;
    }

    static int zoom(Context context) {
        return clampZoom(prefs(context).getInt(KEY_ZOOM, DEFAULT_ZOOM));
    }

    static int clampZoom(int value) {
        if (value < MIN_ZOOM) {
            return MIN_ZOOM;
        }
        if (value > MAX_ZOOM) {
            return MAX_ZOOM;
        }
        return value;
    }

    static String hint(Context context) {
        String value = prefs(context).getString(KEY_HINT, "");
        return value == null ? "" : value;
    }

    static String hintColor(Context context) {
        String value = prefs(context).getString(KEY_HINT_COLOR, DEFAULT_HINT_COLOR);
        if (value == null || value.trim().isEmpty()) {
            return DEFAULT_HINT_COLOR;
        }
        return value.trim();
    }

    static void saveConnection(Context context, String host, int apiPort) {
        prefs(context).edit()
                .putString(KEY_HOST, host == null ? "" : host.trim())
                .putInt(KEY_API_PORT, apiPort)
                .apply();
    }

    static void save(Context context, String url, int timeoutSec, int zoom, String hint, String hintColor) {
        prefs(context).edit()
                .putString(KEY_URL, url == null ? "" : url)
                .putInt(KEY_TIMEOUT, timeoutSec)
                .putInt(KEY_ZOOM, clampZoom(zoom))
                .putString(KEY_HINT, hint == null ? "" : hint)
                .putString(KEY_HINT_COLOR, hintColor == null ? DEFAULT_HINT_COLOR : hintColor)
                .apply();
    }

    private static void migrateLegacyUrl(Context context) {
        SharedPreferences store = prefs(context);
        if (store.contains(KEY_HOST)) {
            return;
        }
        String legacyUrl = store.getString(KEY_URL, "");
        if (legacyUrl == null || legacyUrl.trim().isEmpty()) {
            return;
        }
        try {
            Uri uri = Uri.parse(legacyUrl.trim());
            String host = uri.getHost();
            if (host != null && !host.isEmpty()) {
                store.edit().putString(KEY_HOST, host).apply();
            }
        } catch (Exception ignored) {
            // Ohne gueltige Alt-URL bleibt der Host leer.
        }
    }
}
