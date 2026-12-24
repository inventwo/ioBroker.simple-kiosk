package de.iobroker.viskiosk;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.lang.ref.WeakReference;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

final class IobrokerSync {
    interface Listener {
        void onConfig(String url, int timeoutSec, int zoom, String hint, String hintColor);
    }

    private static final String CHANNEL = "simple-kiosk.0";
    private static final String[] LEGACY_CHANNELS = {
            "0_userdata.0.VIS-inventwo-Kiosk",
            "0_userdata.0.VIS-Kiosk"
    };
    private static final String STATE_URL = CHANNEL + ".url";
    private static final String STATE_TIMEOUT = CHANNEL + ".screensaverTimeout";
    private static final String STATE_ZOOM = CHANNEL + ".zoom";
    private static final String STATE_HINT = CHANNEL + ".hint";
    private static final String STATE_HINT_COLOR = CHANNEL + ".hintColor";
    private static final long INTERVAL_MS = 5000;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final WeakReference<Context> contextRef;
    private final Listener listener;
    private final Runnable pollRunnable = this::pollNow;
    private volatile boolean running;

    IobrokerSync(Context context, Listener listener) {
        this.contextRef = new WeakReference<>(context.getApplicationContext());
        this.listener = listener;
    }

    void start() {
        running = true;
        main.removeCallbacks(pollRunnable);
        main.post(pollRunnable);
    }

    void stop() {
        running = false;
        main.removeCallbacks(pollRunnable);
    }

    private void pollNow() {
        if (!running) {
            return;
        }
        new Thread(() -> {
            try {
                Config config = fetch();
                if (config != null && running) {
                    main.post(() -> listener.onConfig(
                            config.url,
                            config.timeoutSec,
                            config.zoom,
                            config.hint,
                            config.hintColor
                    ));
                }
            } catch (Exception ignored) {
                // Nächster Versuch folgt automatisch.
            } finally {
                if (running) {
                    main.postDelayed(pollRunnable, INTERVAL_MS);
                }
            }
        }, "iobroker-sync").start();
    }

    private Config fetch() throws Exception {
        Context context = contextRef.get();
        if (context == null || !Prefs.hasHost(context)) {
            return null;
        }
        String deviceId = Prefs.deviceId(context);
        register(context, deviceId);
        String assignedChannel = assignedChannel(context, deviceId);
        if (assignedChannel != null) {
            Config assigned = fetchChannel(context, assignedChannel);
            if (assigned != null && assigned.url != null && !assigned.url.isEmpty()) {
                return assigned;
            }
        }
        Config current = fetchChannel(context, CHANNEL);
        if (current != null && current.url != null && !current.url.isEmpty()) {
            return current;
        }
        for (String legacyChannel : LEGACY_CHANNELS) {
            Config legacy = fetchChannel(context, legacyChannel);
            if (legacy != null && legacy.url != null && !legacy.url.isEmpty()) {
                return legacy;
            }
        }
        return current;
    }

    private void register(Context context, String deviceId) {
        if (deviceId == null || deviceId.isEmpty()) {
            return;
        }
        HttpURLConnection connection = null;
        try {
            String payload = URLEncoder.encode(deviceId + "|" + System.currentTimeMillis(), StandardCharsets.UTF_8.name());
            String endpoint = "http://" + Prefs.host(context) + ":" + Prefs.apiPort(context)
                    + "/set/" + CHANNEL + ".register?value=" + payload;
            connection = (HttpURLConnection) new URL(endpoint).openConnection();
            connection.setConnectTimeout(4000);
            connection.setReadTimeout(4000);
            connection.setRequestMethod("GET");
            connection.getResponseCode();
        } catch (Exception ignored) {
            // Die naechste Abfrage versucht die Registrierung erneut.
        } finally {
            if (connection != null) {
                connection.disconnect();
            }
        }
    }

    private String assignedChannel(Context context, String deviceId) {
        if (deviceId == null || deviceId.isEmpty()) {
            return null;
        }
        HttpURLConnection connection = null;
        try {
            String endpoint = "http://" + Prefs.host(context) + ":" + Prefs.apiPort(context)
                    + "/getPlainValue/" + CHANNEL + ".assignments";
            connection = (HttpURLConnection) new URL(endpoint).openConnection();
            connection.setConnectTimeout(4000);
            connection.setReadTimeout(4000);
            connection.setRequestMethod("GET");
            if (connection.getResponseCode() != 200) {
                return null;
            }
            String body = read(connection.getInputStream()).trim();
            if (body.startsWith("\"") && body.endsWith("\"") && body.length() >= 2) {
                body = body.substring(1, body.length() - 1).replace("\\\"", "\"");
            }
            JSONObject json = new JSONObject(body);
            if (!json.has(deviceId) || json.isNull(deviceId)) {
                return null;
            }
            return CHANNEL + ".tablets." + deviceId;
        } catch (Exception ignored) {
            return null;
        } finally {
            if (connection != null) {
                connection.disconnect();
            }
        }
    }

    private Config fetchChannel(Context context, String channel) throws Exception {
        String urlId = channel + ".url";
        String timeoutId = channel + ".screensaverTimeout";
        String hintId = channel + ".hint";
        String hintColorId = channel + ".hintColor";
        String endpoint = "http://" + Prefs.host(context) + ":" + Prefs.apiPort(context)
                + "/getBulk/" + urlId + "," + timeoutId + "," + hintId + "," + hintColorId;
        HttpURLConnection connection = (HttpURLConnection) new URL(endpoint).openConnection();
        connection.setConnectTimeout(4000);
        connection.setReadTimeout(4000);
        connection.setRequestMethod("GET");
        try {
            int code = connection.getResponseCode();
            if (code != 200) {
                return null;
            }
            String body = read(connection.getInputStream());
            String url = valueOf(body, urlId, "");
            if (url == null || url.trim().isEmpty()) {
                return null;
            }
            int timeout = parseTimeout(valueOf(body, timeoutId, String.valueOf(Prefs.timeoutSec(context))));
            int zoom = fetchZoom(context, channel + ".zoom");
            String hint = valueOf(body, hintId, Prefs.hint(context));
            String hintColor = valueOf(body, hintColorId, Prefs.hintColor(context));
            if (hintColor == null || hintColor.trim().isEmpty()) {
                hintColor = Prefs.DEFAULT_HINT_COLOR;
            }
            return new Config(url.trim(), timeout, zoom, hint == null ? "" : hint.trim(), hintColor.trim());
        } finally {
            connection.disconnect();
        }
    }

    private static String valueOf(String body, String id, String fallback) {
        try {
            String trimmed = body == null ? "" : body.trim();
            if (trimmed.startsWith("[")) {
                JSONArray json = new JSONArray(trimmed);
                for (int i = 0; i < json.length(); i++) {
                    JSONObject state = json.optJSONObject(i);
                    if (state == null || !id.equals(state.optString("id")) || state.isNull("val")) {
                        continue;
                    }
                    return String.valueOf(state.opt("val"));
                }
                return fallback;
            }
            JSONObject json = new JSONObject(trimmed);
            JSONObject state = json.optJSONObject(id);
            if (state == null || state.isNull("val")) {
                return fallback;
            }
            return String.valueOf(state.opt("val"));
        } catch (Exception e) {
            return fallback;
        }
    }

    private static int parseTimeout(String raw) {
        try {
            int value = (int) Math.round(Double.parseDouble(raw));
            if (value < 10) {
                return 10;
            }
            if (value > 3600) {
                return 3600;
            }
            return value;
        } catch (Exception e) {
            return Prefs.DEFAULT_TIMEOUT_SEC;
        }
    }

    private int fetchZoom(Context context, String zoomId) {
        HttpURLConnection connection = null;
        try {
            String endpoint = "http://" + Prefs.host(context) + ":" + Prefs.apiPort(context)
                    + "/getPlainValue/" + zoomId;
            connection = (HttpURLConnection) new URL(endpoint).openConnection();
            connection.setConnectTimeout(4000);
            connection.setReadTimeout(4000);
            connection.setRequestMethod("GET");
            if (connection.getResponseCode() != 200) {
                return Prefs.DEFAULT_ZOOM;
            }
            String body = read(connection.getInputStream()).trim();
            if (body.startsWith("\"") && body.endsWith("\"") && body.length() >= 2) {
                body = body.substring(1, body.length() - 1);
            }
            if (body.isEmpty() || "null".equals(body) || "undefined".equals(body)) {
                return Prefs.DEFAULT_ZOOM;
            }
            return parseZoom(body);
        } catch (Exception ignored) {
            return Prefs.DEFAULT_ZOOM;
        } finally {
            if (connection != null) {
                connection.disconnect();
            }
        }
    }

    private static int parseZoom(String raw) {
        try {
            int value = (int) Math.round(Double.parseDouble(raw));
            if (value < Prefs.MIN_ZOOM) {
                return Prefs.MIN_ZOOM;
            }
            if (value > Prefs.MAX_ZOOM) {
                return Prefs.MAX_ZOOM;
            }
            return value;
        } catch (Exception e) {
            return Prefs.DEFAULT_ZOOM;
        }
    }

    private static String read(InputStream stream) throws Exception {
        StringBuilder builder = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                builder.append(line);
            }
        }
        return builder.toString();
    }

    private static final class Config {
        final String url;
        final int timeoutSec;
        final int zoom;
        final String hint;
        final String hintColor;

        Config(String url, int timeoutSec, int zoom, String hint, String hintColor) {
            this.url = url;
            this.timeoutSec = timeoutSec;
            this.zoom = zoom;
            this.hint = hint;
            this.hintColor = hintColor;
        }
    }
}
