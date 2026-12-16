# UniLine — Full University Management System

**UniLine** — полноценная информационная система управления университетом с единым FastAPI Backend, архитектурой **двух раздельных баз данных PostgreSQL** (`uniline_auth` и `uniline_academic`), нативным **Android-приложением** (Kotlin + Jetpack Compose + Material 3 + Room Offline Mode) и **Веб-порталом** (React + TypeScript + Vite + Tailwind CSS).

---

## 1. Структура проекта

```text
UNILINE/
├── android/                 # Нативное Android-приложение (Kotlin, Jetpack Compose, Room, Retrofit, WorkManager)
├── backend/                 # FastAPI REST API, SQLAlchemy 2.0, Alembic, Argon2id, PyJWT, pytest
│   ├── app/
│   │   ├── api/             # auth, users, university, schedule, grades, attendance, assignments, extras, analytics
│   │   ├── core/            # Конфигурация (.env)
│   │   ├── database/        # Два отдельных Engine/Session (uniline_auth & uniline_academic)
│   │   ├── models/          # ORM-модели для обеих БД (связь по auth_user_id UUID без cross-DB FK)
│   │   ├── schemas/         # Pydantic v2 схемы
│   │   ├── security/        # Argon2id, JWT, RBAC зависимости
│   │   ├── services/        # Конфликты расписания, Room Finder, уведомления, аудит
│   │   ├── cli.py           # CLI создания главного администратора
│   │   ├── seed.py          # Генератор демонстрационных данных (только APP_ENV=development)
│   │   └── main.py          # Точка входа FastAPI + CORS + Rate Limiter
│   ├── migrations/          # Отдельные Alembic-миграции для auth и academic
│   └── tests/               # Интеграционные E2E и security тесты (pytest)
├── web/                     # Веб-портал (React 18, TypeScript, Vite, Tailwind, Recharts, Lucide)
├── database/
│   ├── init/                # SQL-инициализация двух БД PostgreSQL с раздельными пользователями
│   └── backups/             # Резервные копии БД
├── scripts/                 # PowerShell-скрипты запуска, Firewall, backup/restore
├── docker-compose.yml       # PostgreSQL 16 + Backend
└── .env.example             # Шаблон переменных окружения
```

---

## 2. Быстрый старт (Windows 11)

### Шаг 1. Настройка переменных окружения
Скопируйте `.env.example` в `.env` и при необходимости задайте свои пароли и `JWT_SECRET_KEY`:
```powershell
Copy-Item .env.example .env
```

### Шаг 2. Запуск PostgreSQL (Docker Compose — рекомендуется)
```powershell
docker compose up -d postgres
```
Скрипт `database/init/01-init-databases.sql` автоматически создаст две отдельные базы:
- `uniline_auth` (пользователь `uniline_auth_user`)
- `uniline_academic` (пользователь `uniline_academic_user`)

> **Примечание:** Для локальной разработки без установленного PostgreSQL Backend автоматически поддерживает запуск с двумя раздельными файлами `backend/uniline_auth.db` и `backend/uniline_academic.db`, если в `.env` не указаны PostgreSQL URL.

### Шаг 3. Создание главного администратора (CLI)
```powershell
cd backend
.\.venv\Scripts\python.exe -m app.cli create-admin --username main_admin --email admin@uniline.edu --first-name Арман --last-name Нурланов
```

### Шаг 4. Загрузка демонстрационных данных (только для development)
```powershell
cd backend
.\.venv\Scripts\python.exe -m app.seed
```
Создаются: 2 факультета, 3 кафедры, 4 специальности, 6 групп (`SE-23-1`..`AM-24-1`), 10 преподавателей, 60 студентов, 15 предметов с цветами линии метро, 20 аудиторий, расписание, оценки, посещаемость, задания и объявления.

**Демонстрационные аккаунты (только `APP_ENV=development`):**
| Роль | Логин | Пароль |
|---|---|---|
| Super Admin | `superadmin` | `UniLineSuper!2026` |
| Admin | `dean_admin` | `UniLineAdmin!2026` |
| Teacher | `teacher1` .. `teacher10` | `Teacher!2026` |
| Student | `student1` .. `student60` | `Student!2026` |

### Шаг 5. Запуск Backend и Web одной командой
```powershell
.\scripts\start-dev.ps1
```
- Backend API: `http://localhost:8000`
- Swagger / OpenAPI: `http://localhost:8000/docs`
- Web Portal: `http://localhost:5173`

---

## 3. Подключение физического Android-смартфона по Wi-Fi

1. Откройте порты `8000` и `5173` в Windows Firewall (запуск от имени администратора):
   ```powershell
   .\scripts\setup-firewall.ps1
   ```
2. Узнайте локальный IPv4-адрес компьютера (`ipconfig`), например `192.168.1.50`.
3. В Android-приложении на экране входа (или в разделе **Профиль → Адрес сервера API**) укажите:
   - Для Android Emulator: `http://10.0.2.2:8000/api/v1/`
   - Для физического телефона в той же Wi-Fi сети: `http://192.168.1.50:8000/api/v1/`

---

## 4. Android Studio и сборка APK

1. Откройте папку `android/` в **Android Studio**.
2. Дождитесь синхронизации Gradle.
3. Запустите на эмуляторе или подключенном смартфоне (USB Debugging).
4. Сборка APK из командной строки:
   ```powershell
   cd android
   .\gradlew.bat assembleDebug
   # или для релиза:
   .\gradlew.bat assembleRelease
   ```

---

## 5. Тестирование и резервное копирование

### Запуск автотестов Backend (E2E, конфликты расписания, QR-посещаемость, RBAC, изоляция данных)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Резервное копирование и восстановление PostgreSQL
```powershell
.\scripts\backup-db.ps1
.\scripts\restore-db.ps1 -AuthDumpFile .\database\backups\uniline_auth_XXXX.dump -AcademicDumpFile .\database\backups\uniline_academic_XXXX.dump
```
