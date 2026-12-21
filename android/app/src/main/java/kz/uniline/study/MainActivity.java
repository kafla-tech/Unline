package kz.uniline.study;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

public class MainActivity extends Activity {

    private static final int STUDENT = 0;
    private static final int TEACHER = 1;
    private static final int ADMIN = 2;

    private static final int HOME = 0;
    private static final int SCHEDULE = 1;
    private static final int TASKS = 2;
    private static final int GRADES = 3;
    private static final int PROFILE = 4;

    private final String[] roles = {"Студент", "Преподаватель", "Администратор"};
    private final String[] shortDays = {"Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"};
    private final String[] days = {
            "Понедельник", "Вторник", "Среда", "Четверг",
            "Пятница", "Суббота", "Воскресенье"
    };

    // Один и тот же номер обозначает предмет, его аудиторию, балл и задание.
    private final String[] subjects = {
            "Высшая математика",
            "Физика",
            "Английский язык",
            "Алгоритмы и структуры данных",
            "Базы данных PostgreSQL"
    };

    private final String[] rooms = {"410", "208", "319", "307", "305"};
    private final String[] buildings = {"Корпус A", "Корпус B", "Корпус A", "Корпус C", "Корпус B"};
    private final String[] teachers = {
            "Ахметова Г.С.",
            "Сарсенов А.К.",
            "Иванова Е.В.",
            "Нурланов Б.Т.",
            "Касымова Д.М."
    };
    private final int[] initialGrades = {85, 90, 78, 95, 88};
    private final int[] initialVisits = {8, 9, 10, 7, 9};
    private final int[] colors = {0xFF536AC6, 0xFF9670CB, 0xFFC77424, 0xFF248365, 0xFFD53978};

    private final String[] initialTasks = {
            "Решить уравнения 1–5 из раздела 3",
            "Подготовить отчёт по лабораторной работе",
            "Написать эссе My university",
            "Найти максимум в массиве на Java",
            "Создать таблицу студентов"
    };

    // В каждой строке три пары. Числа внутри строки — индексы предметов.
    private final String[] times = {"09:00", "10:30", "12:00"};
    private final String[] timeRanges = {"09:00 – 10:20", "10:30 – 11:50", "12:00 – 13:20"};
    private final int[][] timetable = {
            {0, 1, 3},  // Понедельник
            {2, 3, 4},  // Вторник
            {4, 0, 1},  // Среда
            {1, 2, 0},  // Четверг
            {3, 4, 2}   // Пятница
    };

    private SharedPreferences storage;
    private ApiClient apiClient;
    private LocalDatabaseHelper localDb;
    private String lastServerStatus = "Не проверялось";
    private LinearLayout content;
    private ScrollView scroll;
    private Button roleButton;
    private TextView[] tabs;

    private int role;
    private int currentPage;
    private int selectedDay;
    private boolean showingTicket = false;
    private int ticketDay = 0;
    private int ticketLesson = 0;

    // Android вызывает этот метод при открытии приложения.
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.activity_main);

        storage = getSharedPreferences("uniline", MODE_PRIVATE);
        apiClient = new ApiClient(storage);
        localDb = new LocalDatabaseHelper(this);
        role = storage.getInt("role", STUDENT);
        selectedDay = getToday();
        currentPage = HOME;

        if (state != null) {
            selectedDay = state.getInt("day");
            currentPage = state.getInt("page");
            showingTicket = state.getBoolean("showingTicket", false);
            ticketDay = state.getInt("ticketDay", 0);
            ticketLesson = state.getInt("ticketLesson", 0);
        }

        setupMenu();
        openPage(currentPage);
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putInt("day", selectedDay);
        state.putInt("page", currentPage);
        state.putBoolean("showingTicket", showingTicket);
        state.putInt("ticketDay", ticketDay);
        state.putInt("ticketLesson", ticketLesson);
    }

    @Override
    public void onBackPressed() {
        if (showingTicket) {
            showingTicket = false;
            scroll.scrollTo(0, 0);
            refreshPage();
            return;
        }
        super.onBackPressed();
    }

    private void setupMenu() {
        content = findViewById(R.id.content);
        scroll = findViewById(R.id.scroll);
        roleButton = findViewById(R.id.role_button);

        roleButton.setOnClickListener(view -> chooseRole());
        findViewById(R.id.news_button).setOnClickListener(view -> showNews());

        tabs = new TextView[5];
        tabs[HOME] = findViewById(R.id.nav_home);
        tabs[SCHEDULE] = findViewById(R.id.nav_calendar);
        tabs[TASKS] = findViewById(R.id.nav_tasks);
        tabs[GRADES] = findViewById(R.id.nav_stats);
        tabs[PROFILE] = findViewById(R.id.nav_person);

        for (int i = 0; i < tabs.length; i++) {
            int page = i;
            tabs[i].setOnClickListener(view -> openPage(page));
        }
    }

    private void openPage(int page) {
        showingTicket = false;
        currentPage = page;
        scroll.scrollTo(0, 0);
        refreshPage();
    }

    private void refreshPage() {
        content.removeAllViews();
        roleButton.setText(roles[role]);

        for (int i = 0; i < tabs.length; i++) {
            tabs[i].setSelected(i == currentPage);
        }

        if (showingTicket) {
            showTicket(ticketDay, ticketLesson);
            return;
        }

        switch (currentPage) {
            case HOME:
                showHome();
                break;
            case SCHEDULE:
                showSchedule();
                break;
            case TASKS:
                showTasks();
                break;
            case GRADES:
                showGrades();
                break;
            case PROFILE:
                showProfile();
                break;
        }
    }

    // Главная страница

    private void showHome() {
        showDate();
        showSummary();

        int today = getToday();
        if (today < timetable.length) {
            addHeading("Сегодня");
            showLessons(today);
        } else {
            addHeading("В понедельник");
            showLessons(0);
        }

        LinearLayout card = addCard("Объявление", getNews());
        if (role == ADMIN) {
            addButton(card, "Изменить объявление", view -> editText("Объявление", "news", getNews()));
        }
    }

    private void showDate() {
        SimpleDateFormat format = new SimpleDateFormat("d MMMM · EEEE", new Locale("ru"));
        View banner = addLayout(R.layout.hero);
        setText(banner, R.id.date, format.format(new Date()));
    }

    private void showSummary() {
        View summary = addLayout(R.layout.summary);
        String completed = countAnswers() + " / " + subjects.length;

        setText(summary, R.id.average, getAverageText());
        setText(summary, R.id.completed, completed);

        summary.findViewById(R.id.average_card).setOnClickListener(view -> openPage(GRADES));
        summary.findViewById(R.id.completed_card).setOnClickListener(view -> openPage(TASKS));
    }

    private String getNews() {
        String message = "В пятницу после занятий состоится встреча группы в аудитории 410.";
        return storage.getString("news", message);
    }

    private void showNews() {
        new AlertDialog.Builder(this)
                .setTitle("Объявление")
                .setMessage(getNews())
                .setPositiveButton("Закрыть", null)
                .show();
    }

    // Расписание

    private int getToday() {
        int day = Calendar.getInstance().get(Calendar.DAY_OF_WEEK);
        if (day == Calendar.SUNDAY) {
            return 6;
        }
        return day - Calendar.MONDAY;
    }

    private void showSchedule() {
        LinearLayout week = (LinearLayout) addLayout(R.layout.week);
        for (int day = 0; day < days.length; day++) {
            addDayButton(week, day);
        }

        if (selectedDay >= timetable.length) {
            addCard(days[selectedDay], "Выходной. Занятий нет.");
            return;
        }

        addHeading(days[selectedDay]);
        showLessons(selectedDay);
    }

    private void addDayButton(LinearLayout week, int day) {
        TextView button = (TextView) getLayoutInflater().inflate(R.layout.day, week, false);
        button.setText(shortDays[day]);
        button.setSelected(day == selectedDay);
        button.setOnClickListener(view -> {
            selectedDay = day;
            refreshPage();
        });
        week.addView(button);
    }

    private void showLessons(int day) {
        for (int lesson = 0; lesson < times.length; lesson++) {
            showLesson(day, lesson);
        }
    }

    private void showLesson(int day, int lesson) {
        String key = "lesson" + day + "_" + lesson;
        int subject = storage.getInt(key, timetable[day][lesson]);

        String type = "Практика";
        if (lesson == 0) {
            type = "Лекция";
        }

        View card = addLayout(R.layout.lesson);
        setText(card, R.id.time, times[lesson]);
        setText(card, R.id.subject, subjects[subject]);
        setText(card, R.id.details, "Ауд. " + rooms[subject] + "  ·  " + type);
        card.findViewById(R.id.stripe).setBackgroundColor(colors[subject]);

        card.setOnClickListener(view -> {
            showingTicket = true;
            ticketDay = day;
            ticketLesson = lesson;
            scroll.scrollTo(0, 0);
            refreshPage();
        });

        if (role == ADMIN) {
            View editIcon = card.findViewById(R.id.edit_icon);
            editIcon.setVisibility(View.VISIBLE);
            String title = days[day] + " · " + times[lesson];
            editIcon.setOnClickListener(view -> chooseSubject(title, key));
        }
    }

    private void showTicket(int day, int lesson) {
        String key = "lesson" + day + "_" + lesson;
        int subject = storage.getInt(key, timetable[day][lesson]);
        String type = (lesson == 0) ? "Лекция" : "Практика";

        View ticket = addLayout(R.layout.ticket);
        ticket.findViewById(R.id.ticket_back).setOnClickListener(view -> {
            showingTicket = false;
            scroll.scrollTo(0, 0);
            refreshPage();
        });

        float radius = 20f * getResources().getDisplayMetrics().density;
        GradientDrawable headerBg = new GradientDrawable();
        headerBg.setColor(colors[subject]);
        headerBg.setCornerRadii(new float[]{radius, radius, radius, radius, 0f, 0f, 0f, 0f});
        ticket.findViewById(R.id.ticket_header).setBackground(headerBg);

        setText(ticket, R.id.ticket_station, "СТАНЦИЯ " + (lesson + 1) + " ИЗ " + times.length);
        setText(ticket, R.id.ticket_subject, subjects[subject]);
        setText(ticket, R.id.ticket_time, timeRanges[lesson]);
        setText(ticket, R.id.ticket_room, rooms[subject] + ", " + buildings[subject]);
        setText(ticket, R.id.ticket_teacher, teachers[subject]);
        setText(ticket, R.id.ticket_type, type);

        BarcodeView barcode = ticket.findViewById(R.id.ticket_barcode);
        barcode.setSeed((day + 1) * 31 + (lesson + 1) * 17 + subject * 13);

        String noteKey = "lesson_note_" + day + "_" + lesson;
        String note = storage.getString(noteKey, "");
        TextView noteText = ticket.findViewById(R.id.ticket_note_text);
        if (note.isEmpty()) {
            noteText.setText("Нажмите, чтобы добавить личную заметку к паре...");
            noteText.setTextColor(0xFF7A5A68);
        } else {
            noteText.setText(note);
            noteText.setTextColor(0xFF2A1420);
        }
        ticket.findViewById(R.id.ticket_note_box).setOnClickListener(
                view -> editText("Личная заметка к паре", noteKey, note)
        );

        if (role == ADMIN) {
            LinearLayout adminActions = ticket.findViewById(R.id.ticket_admin_actions);
            String title = days[day] + " · " + times[lesson];
            addButton(adminActions, "Изменить предмет", view -> chooseSubject(title, key));
        }
    }

    private void chooseSubject(String title, String key) {
        new AlertDialog.Builder(this)
                .setTitle(title)
                .setItems(subjects, (dialog, subject) -> {
                    storage.edit().putInt(key, subject).apply();
                    refreshPage();
                })
                .show();
    }

    // Задания

    private int countAnswers() {
        int count = 0;
        for (int i = 0; i < subjects.length; i++) {
            if (storage.contains("answer" + i)) {
                count++;
            }
        }
        return count;
    }

    private void showTasks() {
        addHeading("Задания");
        for (int i = 0; i < subjects.length; i++) {
            showTask(i);
        }
    }

    private void showTask(int subject) {
        String taskKey = "task" + subject;
        String answerKey = "answer" + subject;
        String task = storage.getString(taskKey, initialTasks[subject]);
        String answer = storage.getString(answerKey, "");

        LinearLayout card = addCard(subjects[subject], task);
        String buttonTitle = "Сдать ответ";

        if (!answer.isEmpty()) {
            TextView result = card.findViewById(R.id.answer);
            result.setVisibility(View.VISIBLE);
            result.setText("Ответ сдан\n" + answer);
            buttonTitle = "Изменить ответ";
        }

        if (role == STUDENT) {
            addButton(card, buttonTitle, view -> editText("Ответ на задание", answerKey, answer));
        }

        if (role == TEACHER) {
            addButton(card, "Заменить задание", view -> editText("Новое задание", taskKey, task));
        }
    }

    // Оценки и посещаемость

    private int getGrade(int subject) {
        return storage.getInt("grade" + subject, initialGrades[subject]);
    }

    private double calculateAverage() {
        int sum = 0;
        for (int i = 0; i < subjects.length; i++) {
            sum += getGrade(i);
        }
        return (double) sum / subjects.length;
    }

    private String getAverageText() {
        return String.format(new Locale("ru"), "%.1f", calculateAverage());
    }

    private int getVisits(int subject) {
        return storage.getInt("visit" + subject, initialVisits[subject]);
    }

    private int getTotalLessons(int subject) {
        return storage.getInt("total" + subject, 10);
    }

    private String getAttendanceText(int subject) {
        int visits = getVisits(subject);
        int total = getTotalLessons(subject);
        int percent = Math.round(100f * visits / total);

        return "Посещено " + visits + " из " + total + " занятий  ·  " + percent + "%";
    }

    private void showGrades() {
        addHeading("Баллы и посещаемость");
        addCard("Средний балл", getAverageText() + " / 100");

        for (int i = 0; i < subjects.length; i++) {
            showGrade(i);
        }
    }

    private void showGrade(int subject) {
        int grade = getGrade(subject);
        int color = colors[subject];
        LinearLayout card = (LinearLayout) addLayout(R.layout.grade);

        setText(card, R.id.subject, subjects[subject]);
        setText(card, R.id.attendance, getAttendanceText(subject));

        TextView score = card.findViewById(R.id.score);
        score.setText(String.valueOf(grade));
        score.setTextColor(color);

        ProgressBar progress = card.findViewById(R.id.progress);
        progress.setProgress(grade);
        progress.setProgressTintList(ColorStateList.valueOf(color));

        if (role == TEACHER) {
            addButton(card, "Изменить балл", view -> editGrade(subject));
            addButton(card, "Отметить посещение", view -> markAttendance(subject));
        }
    }

    private void editGrade(int subject) {
        EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_NUMBER);
        input.setText(String.valueOf(getGrade(subject)));
        input.selectAll();

        AlertDialog dialog = createDialog("Балл от 0 до 100", input);
        Button save = dialog.getButton(AlertDialog.BUTTON_POSITIVE);
        save.setOnClickListener(view -> {
            if (saveGrade(subject, input)) {
                dialog.dismiss();
                refreshPage();
            }
        });
    }

    private boolean saveGrade(int subject, EditText input) {
        String value = input.getText().toString().trim();
        int grade;

        try {
            grade = Integer.parseInt(value);
        } catch (NumberFormatException error) {
            input.setError("Введите целое число");
            return false;
        }

        if (grade < 0 || grade > 100) {
            input.setError("Введите число от 0 до 100");
            return false;
        }

        storage.edit().putInt("grade" + subject, grade).apply();
        return true;
    }

    private void markAttendance(int subject) {
        String[] options = {"Присутствовал", "Отсутствовал"};

        new AlertDialog.Builder(this)
                .setTitle("Новое занятие")
                .setItems(options, (dialog, choice) -> saveAttendance(subject, choice == 0))
                .show();
    }

    private void saveAttendance(int subject, boolean present) {
        int total = getTotalLessons(subject) + 1;
        int visits = getVisits(subject);

        if (present) {
            visits++;
        }

        SharedPreferences.Editor editor = storage.edit();
        editor.putInt("total" + subject, total);
        editor.putInt("visit" + subject, visits);
        editor.apply();
        refreshPage();
    }

    // Профиль

    private void showProfile() {
        LinearLayout profile = addCard(roles[role], "Группа SE-23-1 · Учебный режим");
        addButton(profile, "Сменить роль", view -> chooseRole());

        String key = "note" + role;
        String note = storage.getString(key, "");
        String preview = note;
        if (note.isEmpty()) {
            preview = "Пока нет записей";
        }

        LinearLayout card = addCard("Моя заметка", preview);
        addButton(card, "Редактировать", view -> editText("Моя заметка", key, note));

        // Блок подключения к серверу FastAPI и двум базам данных + локальному SQLite
        int cachedGrades = localDb.countRows(LocalDatabaseHelper.TABLE_GRADES);
        int cachedNews = localDb.countRows(LocalDatabaseHelper.TABLE_ANNOUNCEMENTS);
        int syncLogs = localDb.countRows(LocalDatabaseHelper.TABLE_SYNC_LOG);

        String dbInfo = "Сервер: " + apiClient.getBaseUrl() + "\n"
                + "Статус: " + lastServerStatus + "\n"
                + "Аккаунт JWT: " + apiClient.getUserDisplay() + "\n"
                + "Локальная БД SQLite: оценок " + cachedGrades + ", объявлений " + cachedNews + ", логов " + syncLogs;

        LinearLayout serverCard = addCard("Сервер и БД (FastAPI + PostgreSQL)", dbInfo);
        addButton(serverCard, "Настроить адрес сервера", view -> editServerUrl());
        addButton(serverCard, "Проверить 2 БД (/health)", view -> checkServerHealth());

        if (!apiClient.isLoggedIn()) {
            addButton(serverCard, "Войти через FastAPI (JWT)", view -> showLoginDialog());
        } else {
            addButton(serverCard, "Синхронизировать с БД", view -> syncFromServer());
            addButton(serverCard, "Выйти с сервера", view -> {
                apiClient.logout();
                lastServerStatus = "Выход выполнен (локальный режим)";
                refreshPage();
            });
        }
    }

    private void editServerUrl() {
        EditText input = new EditText(this);
        input.setText(apiClient.getBaseUrl());
        input.setSelection(apiClient.getBaseUrl().length());

        AlertDialog dialog = createDialog("URL сервера FastAPI", input);
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(view -> {
            apiClient.setBaseUrl(input.getText().toString());
            lastServerStatus = "Адрес обновлён";
            dialog.dismiss();
            refreshPage();
        });
    }

    private void checkServerHealth() {
        lastServerStatus = "Проверка подключения...";
        refreshPage();
        apiClient.checkHealth((ok, code, body, latencyMs, error) -> {
            if (ok) {
                try {
                    JSONObject obj = new JSONObject(body);
                    JSONArray dbs = obj.optJSONArray("databases");
                    String dbList = (dbs != null) ? dbs.toString() : "uniline_auth, uniline_academic";
                    lastServerStatus = "ONLINE (" + latencyMs + " мс) · БД: " + dbList;
                    localDb.logSync("/health", "OK", lastServerStatus);
                } catch (Exception e) {
                    lastServerStatus = "ONLINE (" + latencyMs + " мс)";
                }
            } else {
                lastServerStatus = "OFFLINE · " + error;
                localDb.logSync("/health", "ERROR", error);
            }
            refreshPage();
        });
    }

    private void showLoginDialog() {
        LinearLayout form = new LinearLayout(this);
        form.setOrientation(LinearLayout.VERTICAL);
        int pad = (int) (16 * getResources().getDisplayMetrics().density);
        form.setPadding(pad, pad / 2, pad, 0);

        EditText loginInput = new EditText(this);
        loginInput.setHint("Логин (например, student1)");
        loginInput.setText("student1");
        form.addView(loginInput);

        EditText passInput = new EditText(this);
        passInput.setHint("Пароль");
        passInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        form.addView(passInput);

        AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle("Вход в uniline_auth (JWT)")
                .setView(form)
                .setNegativeButton("Отмена", null)
                .setPositiveButton("Войти", null)
                .show();

        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(view -> {
            String username = loginInput.getText().toString().trim();
            String password = passInput.getText().toString();
            if (username.isEmpty() || password.isEmpty()) {
                Toast.makeText(this, "Введите логин и пароль", Toast.LENGTH_SHORT).show();
                return;
            }
            apiClient.login(username, password, (ok, code, body, latencyMs, error) -> {
                if (ok) {
                    try {
                        JSONObject json = new JSONObject(body);
                        apiClient.saveSession(json);
                        lastServerStatus = "Авторизован (" + latencyMs + " мс)";
                        localDb.logSync("/api/v1/auth/login", "OK", username);
                        dialog.dismiss();
                        syncFromServer();
                    } catch (Exception e) {
                        Toast.makeText(this, "Ошибка ответа сервера", Toast.LENGTH_SHORT).show();
                    }
                } else {
                    localDb.logSync("/api/v1/auth/login", "ERROR", error);
                    Toast.makeText(this, "Ошибка входа: " + error, Toast.LENGTH_LONG).show();
                }
            });
        });
    }

    private void syncFromServer() {
        lastServerStatus = "Синхронизация с uniline_academic...";
        refreshPage();

        apiClient.fetchGrades((okGrades, codeG, bodyG, latG, errG) -> {
            int savedGrades = 0;
            if (okGrades) {
                JSONArray grades = ApiClient.parseArraySafe(bodyG);
                for (int i = 0; i < grades.length(); i++) {
                    JSONObject g = grades.optJSONObject(i);
                    if (g == null) continue;
                    localDb.saveGrade(
                            g.optString("id"),
                            g.optString("subject_name"),
                            g.optDouble("score", 0),
                            g.optDouble("max_score", 100),
                            g.optString("letter_grade", "")
                    );
                    savedGrades++;
                }
                localDb.logSync("/api/v1/grades", "OK", "Сохранено: " + savedGrades);
            } else {
                localDb.logSync("/api/v1/grades", "ERROR", errG);
            }

            final int totalGrades = savedGrades;
            apiClient.fetchAnnouncements((okNews, codeN, bodyN, latN, errN) -> {
                int savedNews = 0;
                if (okNews) {
                    JSONArray items = ApiClient.parseArraySafe(bodyN);
                    for (int i = 0; i < items.length(); i++) {
                        JSONObject item = items.optJSONObject(i);
                        if (item == null) continue;
                        localDb.saveAnnouncement(
                                item.optString("id"),
                                item.optString("title"),
                                item.optString("body", item.optString("content", ""))
                        );
                        savedNews++;
                    }
                    String latest = localDb.getLatestAnnouncementBody();
                    if (latest != null && !latest.isEmpty()) {
                        storage.edit().putString("news", latest).apply();
                    }
                    localDb.logSync("/api/v1/announcements", "OK", "Сохранено: " + savedNews);
                } else {
                    localDb.logSync("/api/v1/announcements", "ERROR", errN);
                }

                if (okGrades || okNews) {
                    lastServerStatus = "Синхронизировано: оценок " + totalGrades + ", объявлений " + savedNews;
                } else {
                    lastServerStatus = "Ошибка синхронизации: " + (errG != null ? errG : errN);
                }
                refreshPage();
            });
        });
    }

    private void chooseRole() {
        new AlertDialog.Builder(this)
                .setTitle("Выберите роль")
                .setItems(roles, (dialog, choice) -> {
                    role = choice;
                    storage.edit().putInt("role", role).apply();
                    openPage(HOME);
                })
                .show();
    }

    // Общие методы для ввода и сохранения текста

    private AlertDialog createDialog(String title, EditText input) {
        return new AlertDialog.Builder(this)
                .setTitle(title)
                .setView(input)
                .setNegativeButton("Отмена", null)
                .setPositiveButton("Сохранить", null)
                .show();
    }

    private void editText(String title, String key, String oldText) {
        EditText input = new EditText(this);
        input.setText(oldText);
        input.setSelection(oldText.length());

        if (key.startsWith("task")) {
            title = "При замене задания старый ответ удалится";
        }

        AlertDialog dialog = createDialog(title, input);
        Button save = dialog.getButton(AlertDialog.BUTTON_POSITIVE);
        save.setOnClickListener(view -> {
            String text = input.getText().toString().trim();
            if (text.isEmpty() && !key.startsWith("note") && !key.startsWith("lesson_note_")) {
                input.setError("Заполните поле");
                return;
            }

            saveText(key, oldText, text);
            dialog.dismiss();
            refreshPage();
        });
    }

    private void saveText(String key, String oldText, String newText) {
        SharedPreferences.Editor editor = storage.edit();
        editor.putString(key, newText);

        // Например, если изменилось задание task2, удаляем ответ answer2.
        if (key.startsWith("task") && !newText.equals(oldText)) {
            String subject = key.substring(4);
            editor.remove("answer" + subject);
        }
        editor.apply();
    }

    // Готовые элементы интерфейса лежат в папке res/layout.

    private View addLayout(int layout) {
        View block = getLayoutInflater().inflate(layout, content, false);
        content.addView(block);
        return block;
    }

    private void addHeading(String title) {
        TextView heading = (TextView) addLayout(R.layout.heading);
        heading.setText(title);
    }

    private void setText(View card, int field, String text) {
        TextView label = card.findViewById(field);
        label.setText(text);
    }

    private LinearLayout addCard(String title, String description) {
        LinearLayout card = (LinearLayout) addLayout(R.layout.card);
        setText(card, R.id.title, title);
        setText(card, R.id.description, description);
        return card;
    }

    private void addButton(LinearLayout card, String title, View.OnClickListener action) {
        Button button = (Button) getLayoutInflater().inflate(R.layout.action, card, false);
        button.setText(title);
        button.setOnClickListener(action);
        card.addView(button);
    }
}
