package kz.uniline.study;

import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Клиент для подключения Android-приложения UniLine к FastAPI Backend
 * и двум изолированным базам данных (uniline_auth и uniline_academic).
 */
public class ApiClient {

    public static final String DEFAULT_BASE_URL = "http://10.0.2.2:8000";

    private static final String KEY_BASE_URL = "api_base_url";
    private static final String KEY_ACCESS_TOKEN = "api_access_token";
    private static final String KEY_REFRESH_TOKEN = "api_refresh_token";
    private static final String KEY_USER_NAME = "api_user_name";
    private static final String KEY_USER_ROLE = "api_user_role";
    private static final String KEY_USER_GROUP = "api_user_group";

    public interface ApiCallback {
        void onResult(boolean ok, int statusCode, String body, long latencyMs, String error);
    }

    private final SharedPreferences storage;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    public ApiClient(SharedPreferences storage) {
        this.storage = storage;
    }

    public String getBaseUrl() {
        return storage.getString(KEY_BASE_URL, DEFAULT_BASE_URL);
    }

    public void setBaseUrl(String rawUrl) {
        String clean = rawUrl == null ? "" : rawUrl.trim();
        while (clean.endsWith("/")) {
            clean = clean.substring(0, clean.length() - 1);
        }
        if (clean.isEmpty()) {
            clean = DEFAULT_BASE_URL;
        }
        storage.edit().putString(KEY_BASE_URL, clean).apply();
    }

    public boolean isLoggedIn() {
        String token = storage.getString(KEY_ACCESS_TOKEN, "");
        return token != null && !token.isEmpty();
    }

    public String getAccessToken() {
        return storage.getString(KEY_ACCESS_TOKEN, "");
    }

    public String getUserDisplay() {
        String name = storage.getString(KEY_USER_NAME, "");
        String role = storage.getString(KEY_USER_ROLE, "");
        String group = storage.getString(KEY_USER_GROUP, "");
        if (name.isEmpty()) {
            return "Не выполнен вход";
        }
        if (!group.isEmpty()) {
            return name + " (" + role + ", " + group + ")";
        }
        return name + " (" + role + ")";
    }

    public void saveSession(JSONObject loginResponse) {
        String access = loginResponse.optString("access_token", "");
        String refresh = loginResponse.optString("refresh_token", "");
        JSONObject user = loginResponse.optJSONObject("user");

        String name = "";
        String role = "";
        String group = "";
        if (user != null) {
            role = user.optString("role", "");
            group = user.optString("group_name", "");
            JSONObject profile = user.optJSONObject("profile");
            if (profile != null) {
                name = profile.optString("full_name", user.optString("username", ""));
            } else {
                name = user.optString("username", "");
            }
        }

        storage.edit()
                .putString(KEY_ACCESS_TOKEN, access)
                .putString(KEY_REFRESH_TOKEN, refresh)
                .putString(KEY_USER_NAME, name)
                .putString(KEY_USER_ROLE, role)
                .putString(KEY_USER_GROUP, group)
                .apply();
    }

    public void logout() {
        storage.edit()
                .remove(KEY_ACCESS_TOKEN)
                .remove(KEY_REFRESH_TOKEN)
                .remove(KEY_USER_NAME)
                .remove(KEY_USER_ROLE)
                .remove(KEY_USER_GROUP)
                .apply();
    }

    public void checkHealth(ApiCallback callback) {
        request("GET", "/health", null, false, callback);
    }

    public void login(String identifier, String password, ApiCallback callback) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("identifier", identifier);
            payload.put("password", password);
            payload.put("device_name", "UniLine Android (Java)");
            request("POST", "/api/v1/auth/login", payload.toString(), false, callback);
        } catch (Exception e) {
            callback.onResult(false, 0, "", 0, "Ошибка формирования запроса: " + e.getMessage());
        }
    }

    public void fetchGrades(ApiCallback callback) {
        request("GET", "/api/v1/grades", null, true, callback);
    }

    public void fetchAnnouncements(ApiCallback callback) {
        request("GET", "/api/v1/announcements", null, true, callback);
    }

    public void fetchAssignments(ApiCallback callback) {
        request("GET", "/api/v1/assignments", null, true, callback);
    }

    public static JSONArray parseArraySafe(String body) {
        try {
            return new JSONArray(body);
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private void request(String method, String path, String jsonBody, boolean useAuth, ApiCallback callback) {
        final String fullUrl = getBaseUrl() + path;
        final String token = getAccessToken();

        executor.execute(() -> {
            long start = System.currentTimeMillis();
            HttpURLConnection conn = null;
            try {
                URL url = new URL(fullUrl);
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod(method);
                conn.setConnectTimeout(5000);
                conn.setReadTimeout(7000);
                conn.setRequestProperty("Accept", "application/json");

                if (useAuth && token != null && !token.isEmpty()) {
                    conn.setRequestProperty("Authorization", "Bearer " + token);
                }

                if (jsonBody != null) {
                    conn.setDoOutput(true);
                    conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                    try (OutputStream os = conn.getOutputStream()) {
                        os.write(jsonBody.getBytes(StandardCharsets.UTF_8));
                    }
                }

                int code = conn.getResponseCode();
                InputStream stream = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
                String body = readStream(stream);
                long elapsed = System.currentTimeMillis() - start;
                boolean ok = code >= 200 && code < 300;
                String err = ok ? null : ("HTTP " + code + (body.isEmpty() ? "" : ": " + body));
                mainHandler.post(() -> callback.onResult(ok, code, body, elapsed, err));
            } catch (Exception e) {
                long elapsed = System.currentTimeMillis() - start;
                String msg = "Сервер недоступен (" + e.getClass().getSimpleName() + ": " + e.getMessage() + ")";
                mainHandler.post(() -> callback.onResult(false, 0, "", elapsed, msg));
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        });
    }

    private String readStream(InputStream stream) throws Exception {
        if (stream == null) {
            return "";
        }
        StringBuilder sb = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line);
            }
        }
        return sb.toString();
    }
}
