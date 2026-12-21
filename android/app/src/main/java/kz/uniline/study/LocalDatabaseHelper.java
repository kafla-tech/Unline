package kz.uniline.study;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

/**
 * Локальная база данных SQLite (кэш данных, синхронизированных с FastAPI и PostgreSQL).
 * Позволяет приложению работать оффлайн и хранить оценки, задания и объявления в таблицах.
 */
public class LocalDatabaseHelper extends SQLiteOpenHelper {

    private static final String DB_NAME = "uniline_local.db";
    private static final int DB_VERSION = 1;

    public static final String TABLE_GRADES = "grades_cache";
    public static final String TABLE_ANNOUNCEMENTS = "announcements_cache";
    public static final String TABLE_SYNC_LOG = "sync_log";

    public LocalDatabaseHelper(Context context) {
        super(context, DB_NAME, null, DB_VERSION);
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL(
                "CREATE TABLE " + TABLE_GRADES + " (" +
                        "id TEXT PRIMARY KEY, " +
                        "subject_name TEXT NOT NULL, " +
                        "score REAL NOT NULL, " +
                        "max_score REAL NOT NULL, " +
                        "letter_grade TEXT, " +
                        "synced_at INTEGER NOT NULL" +
                        ")"
        );
        db.execSQL(
                "CREATE TABLE " + TABLE_ANNOUNCEMENTS + " (" +
                        "id TEXT PRIMARY KEY, " +
                        "title TEXT NOT NULL, " +
                        "body TEXT NOT NULL, " +
                        "synced_at INTEGER NOT NULL" +
                        ")"
        );
        db.execSQL(
                "CREATE TABLE " + TABLE_SYNC_LOG + " (" +
                        "id INTEGER PRIMARY KEY AUTOINCREMENT, " +
                        "endpoint TEXT NOT NULL, " +
                        "status TEXT NOT NULL, " +
                        "message TEXT, " +
                        "created_at INTEGER NOT NULL" +
                        ")"
        );
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_GRADES);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_ANNOUNCEMENTS);
        db.execSQL("DROP TABLE IF EXISTS " + TABLE_SYNC_LOG);
        onCreate(db);
    }

    public void saveGrade(String id, String subjectName, double score, double maxScore, String letterGrade) {
        SQLiteDatabase db = getWritableDatabase();
        ContentValues values = new ContentValues();
        values.put("id", id);
        values.put("subject_name", subjectName);
        values.put("score", score);
        values.put("max_score", maxScore);
        values.put("letter_grade", letterGrade);
        values.put("synced_at", System.currentTimeMillis());
        db.insertWithOnConflict(TABLE_GRADES, null, values, SQLiteDatabase.CONFLICT_REPLACE);
    }

    public void saveAnnouncement(String id, String title, String body) {
        SQLiteDatabase db = getWritableDatabase();
        ContentValues values = new ContentValues();
        values.put("id", id);
        values.put("title", title);
        values.put("body", body);
        values.put("synced_at", System.currentTimeMillis());
        db.insertWithOnConflict(TABLE_ANNOUNCEMENTS, null, values, SQLiteDatabase.CONFLICT_REPLACE);
    }

    public void logSync(String endpoint, String status, String message) {
        SQLiteDatabase db = getWritableDatabase();
        ContentValues values = new ContentValues();
        values.put("endpoint", endpoint);
        values.put("status", status);
        values.put("message", message);
        values.put("created_at", System.currentTimeMillis());
        db.insert(TABLE_SYNC_LOG, null, values);
    }

    public int countRows(String table) {
        SQLiteDatabase db = getReadableDatabase();
        Cursor cursor = db.rawQuery("SELECT COUNT(*) FROM " + table, null);
        try {
            if (cursor.moveToFirst()) {
                return cursor.getInt(0);
            }
            return 0;
        } finally {
            cursor.close();
        }
    }

    public String getLatestAnnouncementBody() {
        SQLiteDatabase db = getReadableDatabase();
        Cursor cursor = db.rawQuery(
                "SELECT title, body FROM " + TABLE_ANNOUNCEMENTS + " ORDER BY synced_at DESC LIMIT 1",
                null
        );
        try {
            if (cursor.moveToFirst()) {
                String title = cursor.getString(0);
                String body = cursor.getString(1);
                if (title != null && !title.isEmpty()) {
                    return title + ": " + body;
                }
                return body;
            }
            return null;
        } finally {
            cursor.close();
        }
    }

    public void clearCache() {
        SQLiteDatabase db = getWritableDatabase();
        db.delete(TABLE_GRADES, null, null);
        db.delete(TABLE_ANNOUNCEMENTS, null, null);
    }
}
