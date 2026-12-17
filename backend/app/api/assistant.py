from datetime import datetime
import json
import re
from typing import Literal, Optional
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException
import httpx
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_academic_db
from app.models.academic import (
    Assignment,
    AttendanceRecord,
    AttendanceStatus,
    Classroom,
    Grade,
    Group,
    PersonalNote,
    Profile,
    ScheduleTemplate,
    Student,
    Subject,
    Submission,
    Teacher,
)
from app.models.auth import User, UserRole
from app.security.deps import get_current_user

router = APIRouter(prefix="/assistant", tags=["Smart AI Assistant"])

DAY_NAMES_RU = {
    1: "Понедельник",
    2: "Вторник",
    3: "Среда",
    4: "Четверг",
    5: "Пятница",
    6: "Суббота",
    7: "Воскресенье",
}

ALLOWED_SECTIONS = {"dashboard", "schedule", "subjects", "grades", "attendance", "assignments", "notifications", "notes", "settings"}

WMO_WEATHER_RU = {
    0: "ясно",
    1: "преимущественно ясно",
    2: "переменная облачность",
    3: "пасмурно",
    45: "туман",
    48: "изморозь / туман",
    51: "лёгкая морось",
    53: "морось",
    55: "сильная морось",
    61: "небольшой дождь",
    63: "дождь",
    65: "сильный дождь",
    71: "небольшой снег",
    73: "снег",
    75: "сильный снег",
    77: "снежная крупа",
    80: "кратковременный дождь",
    81: "ливень",
    82: "сильный ливень",
    85: "снегопад",
    86: "сильный снегопад",
    95: "гроза",
    96: "гроза с градом",
    99: "сильная гроза с градом",
}

CITY_INFLECTIONS = {
    "алматы": "Алматы",
    "алмате": "Алматы",
    "астане": "Астана",
    "астана": "Астана",
    "шымкенте": "Шымкент",
    "шымкент": "Шымкент",
    "караганде": "Караганда",
    "караганда": "Караганда",
    "актобе": "Актобе",
    "атырау": "Атырау",
    "актау": "Актау",
    "павлодаре": "Павлодар",
    "таразe": "Тараз",
    "таразе": "Тараз",
    "москве": "Москва",
    "питере": "Санкт-Петербург",
    "бишкеке": "Бишкек",
    "ташкенте": "Ташкент",
    "лондоне": "Лондон",
    "токио": "Токио",
    "дубае": "Дубай",
}


async def _maybe_fetch_live_weather(message: str) -> Optional[dict]:
    if not re.search(r"(погод|температур|градус|дожд|снег|weather|ауа\s+рай)", message, flags=re.IGNORECASE):
        return None

    city = "Алматы"
    m = re.search(r"(?:в|во|по|in)\s+([А-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІіA-Za-z\-]{2,32})", message, flags=re.IGNORECASE)
    if m:
        raw_city = m.group(1).strip(" .,?!").lower()
        if raw_city in CITY_INFLECTIONS:
            city = CITY_INFLECTIONS[raw_city]
        elif raw_city.endswith("е") and len(raw_city) > 4:
            city = raw_city[:-1].capitalize()
        else:
            city = m.group(1).strip(" .,?!")

    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            geo = await client.get(
                "https://geocoding-api.open-meteo.com/v1/search",
                params={"name": city, "count": 1, "language": "ru"},
            )
            results = geo.json().get("results") if geo.status_code == 200 else None
            if not results and city != "Алматы":
                geo = await client.get(
                    "https://geocoding-api.open-meteo.com/v1/search",
                    params={"name": "Алматы", "count": 1, "language": "ru"},
                )
                results = geo.json().get("results") if geo.status_code == 200 else None
            if not results:
                return None

            loc = results[0]
            w_resp = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": loc["latitude"],
                    "longitude": loc["longitude"],
                    "current": "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m",
                    "daily": "temperature_2m_max,temperature_2m_min",
                    "forecast_days": 1,
                    "timezone": "auto",
                },
            )
            if w_resp.status_code != 200:
                return None
            w_data = w_resp.json()
            cur = w_data.get("current", {})
            daily = w_data.get("daily", {})
            code = cur.get("weather_code")
            return {
                "city": loc.get("name", city),
                "country": loc.get("country", ""),
                "temperature_c": cur.get("temperature_2m"),
                "feels_like_c": cur.get("apparent_temperature"),
                "humidity_percent": cur.get("relative_humidity_2m"),
                "wind_kmh": cur.get("wind_speed_10m"),
                "condition": WMO_WEATHER_RU.get(code, "переменная облачность"),
                "today_min_c": (daily.get("temperature_2m_min") or [None])[0],
                "today_max_c": (daily.get("temperature_2m_max") or [None])[0],
                "observed_at": cur.get("time"),
            }
    except Exception:
        return None


class ChatHistoryItem(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(..., max_length=2000)


class AssistantChatIn(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    history: list[ChatHistoryItem] = Field(default_factory=list)


def _build_user_context(current_user: User, db: Session) -> dict:
    settings = get_settings()
    try:
        tz = ZoneInfo(settings.TIMEZONE)
    except Exception:
        tz = None
    now = datetime.now(tz) if tz else datetime.now()
    iso_dow = now.isoweekday()

    profile = db.query(Profile).filter(Profile.auth_user_id == current_user.id).first()
    full_name = profile.full_name if profile else current_user.username

    ctx: dict = {
        "now_date": now.strftime("%Y-%m-%d"),
        "now_time": now.strftime("%H:%M"),
        "today_weekday": DAY_NAMES_RU.get(iso_dow, ""),
        "today_day_of_week": iso_dow,
        "user": {
            "username": current_user.username,
            "role": current_user.role.value,
            "full_name": full_name,
        },
        "schedule": [],
        "assignments": [],
        "grades": [],
        "attendance": None,
        "notes": [],
    }

    # Strictly private personal notes
    notes = (
        db.query(PersonalNote)
        .filter(PersonalNote.owner_auth_user_id == current_user.id)
        .order_by(PersonalNote.is_completed.asc(), PersonalNote.created_at.desc())
        .limit(12)
        .all()
    )
    ctx["notes"] = [
        {"title": n.title, "is_completed": n.is_completed}
        for n in notes
    ]

    if current_user.role == UserRole.STUDENT:
        student = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
        if student:
            ctx["user"]["group_name"] = student.group.name if student.group else None
            ctx["user"]["course_year"] = student.course_year
            ctx["user"]["faculty_name"] = student.faculty.name if student.faculty else None

            if student.current_group_id:
                templates = (
                    db.query(ScheduleTemplate)
                    .filter(
                        ScheduleTemplate.group_id == student.current_group_id,
                        ScheduleTemplate.is_active.is_(True),
                    )
                    .order_by(ScheduleTemplate.day_of_week.asc(), ScheduleTemplate.start_time.asc())
                    .all()
                )
                for tpl in templates:
                    subj = db.query(Subject).filter(Subject.id == tpl.subject_id).first()
                    room = db.query(Classroom).filter(Classroom.id == tpl.classroom_id).first()
                    teacher = db.query(Teacher).filter(Teacher.id == tpl.teacher_id).first()
                    t_prof = (
                        db.query(Profile).filter(Profile.id == teacher.profile_id).first()
                        if teacher
                        else None
                    )
                    ctx["schedule"].append(
                        {
                            "day_of_week": tpl.day_of_week,
                            "day_name": DAY_NAMES_RU.get(tpl.day_of_week, ""),
                            "start_time": tpl.start_time.strftime("%H:%M"),
                            "end_time": tpl.end_time.strftime("%H:%M"),
                            "subject": subj.name if subj else "",
                            "code": subj.code if subj else "",
                            "lesson_type": tpl.lesson_type.value,
                            "room": f"{room.building}, каб. {room.room_number}" if room else "",
                            "teacher": t_prof.full_name if t_prof else "",
                        }
                    )

                assignments = (
                    db.query(Assignment)
                    .filter(Assignment.group_id == student.current_group_id)
                    .order_by(Assignment.due_at.asc())
                    .limit(15)
                    .all()
                )
                sub_map = {
                    s.assignment_id: s.status.value
                    for s in db.query(Submission).filter(Submission.student_id == student.id).all()
                }
                for a in assignments:
                    subj = db.query(Subject).filter(Subject.id == a.subject_id).first()
                    ctx["assignments"].append(
                        {
                            "title": a.title,
                            "subject": subj.name if subj else "",
                            "due_at": a.due_at.strftime("%Y-%m-%d"),
                            "max_score": a.max_score,
                            "status": sub_map.get(a.id, "PENDING"),
                        }
                    )

            grades = (
                db.query(Grade)
                .filter(Grade.student_id == student.id)
                .order_by(Grade.graded_at.desc())
                .limit(15)
                .all()
            )
            for g in grades:
                subj = db.query(Subject).filter(Subject.id == g.subject_id).first()
                pct = round((g.score / g.max_score) * 100) if g.max_score else 0
                ctx["grades"].append(
                    {
                        "subject": subj.name if subj else "",
                        "score": g.score,
                        "max_score": g.max_score,
                        "percentage": pct,
                        "letter": g.letter_grade or "",
                    }
                )

            records = db.query(AttendanceRecord).filter(AttendanceRecord.student_id == student.id).all()
            total = len(records)
            present = sum(1 for r in records if r.status == AttendanceStatus.PRESENT)
            late = sum(1 for r in records if r.status == AttendanceStatus.LATE)
            absent = sum(1 for r in records if r.status == AttendanceStatus.ABSENT)
            excused = sum(1 for r in records if r.status == AttendanceStatus.EXCUSED)
            rate = round(((present + late + excused) / total) * 100) if total else 100
            ctx["attendance"] = {
                "rate_percent": rate,
                "present": present,
                "late": late,
                "absent": absent,
                "excused_sick": excused,
                "total": total,
            }

    elif current_user.role == UserRole.TEACHER:
        teacher = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if teacher:
            ctx["user"]["position"] = teacher.position
            ctx["user"]["department_name"] = teacher.department.name if teacher.department else None
            templates = (
                db.query(ScheduleTemplate)
                .filter(
                    ScheduleTemplate.teacher_id == teacher.id,
                    ScheduleTemplate.is_active.is_(True),
                )
                .order_by(ScheduleTemplate.day_of_week.asc(), ScheduleTemplate.start_time.asc())
                .all()
            )
            for tpl in templates:
                subj = db.query(Subject).filter(Subject.id == tpl.subject_id).first()
                room = db.query(Classroom).filter(Classroom.id == tpl.classroom_id).first()
                grp = db.query(Group).filter(Group.id == tpl.group_id).first()
                ctx["schedule"].append(
                    {
                        "day_of_week": tpl.day_of_week,
                        "day_name": DAY_NAMES_RU.get(tpl.day_of_week, ""),
                        "start_time": tpl.start_time.strftime("%H:%M"),
                        "end_time": tpl.end_time.strftime("%H:%M"),
                        "subject": subj.name if subj else "",
                        "group": grp.name if grp else "",
                        "lesson_type": tpl.lesson_type.value,
                        "room": f"{room.building}, каб. {room.room_number}" if room else "",
                    }
                )

            assignments = (
                db.query(Assignment)
                .filter(Assignment.teacher_id == teacher.id)
                .order_by(Assignment.due_at.asc())
                .limit(15)
                .all()
            )
            for a in assignments:
                subj = db.query(Subject).filter(Subject.id == a.subject_id).first()
                grp = db.query(Group).filter(Group.id == a.group_id).first()
                ctx["assignments"].append(
                    {
                        "title": a.title,
                        "subject": subj.name if subj else "",
                        "group": grp.name if grp else "",
                        "due_at": a.due_at.strftime("%Y-%m-%d"),
                        "max_score": a.max_score,
                    }
                )

    return ctx


def _is_forbidden_other_group_query(message: str, own_group: Optional[str]) -> bool:
    low = message.lower()
    if own_group and own_group.lower() in low:
        return False
    return bool(
        re.search(
            r"(чуж\w*\s+групп|друг(ую|ой|их)\s+групп|все\s+групп|остальн\w*\s+групп|\b(?:cs|is|it|se)-\d{2}-\d\b)",
            message,
            flags=re.IGNORECASE,
        )
    )


def _extract_json_payload(raw_text: str) -> dict:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict) and isinstance(parsed.get("text"), str):
            return parsed
    except Exception:
        pass
    return {"text": raw_text.strip(), "card": None, "create_note": None}


@router.post("/chat")
async def chat_with_assistant(
    payload: AssistantChatIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    settings = get_settings()
    context = _build_user_context(current_user, db)
    own_group = context["user"].get("group_name")

    # Strict server-side RBAC check for students requesting other groups
    if current_user.role == UserRole.STUDENT and _is_forbidden_other_group_query(payload.message, own_group):
        return {
            "provider": "rbac-guard",
            "model": settings.GEMINI_MODEL,
            "text": "",
            "card": {
                "tag": "ЗАЩИТА ИНФОРМАЦИИ · RBAC",
                "metric": "403",
                "title": "Доступ к чужой группе ограничен",
                "meta": f"Ваш профиль привязан к группе {own_group or 'текущего аккаунта'}",
                "lines": [
                    "Статус: Запрос отклонён на сервере до обращения к ИИ",
                    f"Доступная группа: {own_group or 'только своя'}",
                ],
                "tone": "security",
                "actionLabel": "Открыть моё расписание →",
                "actionSection": "schedule",
            },
            "advice": {
                "title": "Почему это закрыто",
                "text": "Политика RBAC изолирует учебные и личные данные каждой группы. Ты можешь свободно спрашивать про свои пары, задания, оценки и заметки.",
                "pills": ["Изоляция RBAC", "Только своя группа", "Безопасный доступ"],
            },
        }

    if not settings.GEMINI_API_KEY:
        raise HTTPException(status_code=503, detail="Gemini API key is not configured on backend")

    live_weather = await _maybe_fetch_live_weather(payload.message)
    if live_weather:
        context["live_weather"] = live_weather

    system_prompt = (
        "Ты — Умное перо, универсальный, умный и дружелюбный ИИ-помощник на базе Gemini, встроенный в UniLine.\n"
        "Отвечай на языке пользователя (обычно русский; если пишет на казахском или английском — отвечай на нём).\n"
        "ПРАВИЛА:\n"
        "1. Ты — полноценный учебный наставник и универсальный помощник. Отвечай на ЛЮБЫЕ вопросы: учёба, подготовка к парам и экзаменам, программирование, алгоритмы, SQL, сети, ИБ, наука, погода, повседневные вопросы.\n"
        "2. ПОМОЩЬ В УЧЁБЕ: если студент спрашивает «что подучить», «к чему подготовиться», «что почитать» или просит ссылки — проанализируй его ближайшие пары, дедлайны заданий и оценки с самым низким баллом из контекста, распиши конкретные темы для повторения и обязательно добавь 2–4 реальные рабочие ссылки на проверенные учебные ресурсы в поле advice.links (например: https://visualgo.net, https://cp-algorithms.com, https://leetcode.com, https://postgrespro.ru/docs/postgresql, https://www.postgresql.org/docs/, https://sql-ex.ru, https://developer.mozilla.org, https://learn.javascript.ru, https://react.dev, https://fastapi.tiangolo.com, https://owasp.org/www-project-top-ten/, https://metanit.com, https://stepik.org, https://ru.wikipedia.org). Указывай только реальные существующие HTTPS-ссылки!\n"
        "3. Если вопрос касается расписания, пар, кабинетов, оценок, заданий, посещаемости или заметок — используй ТОЛЬКО точные факты из JSON-контекста пользователя (никогда не выдумывай пары или баллы). В строках расписания пиши время полностью через тире, например: \"09:00–10:30 — Алгоритмы и структуры данных (каб. 102)\".\n"
        "4. Если в контексте есть live_weather — используй эти актуальные данные о погоде прямо сейчас (температура, ощущается как, ветер, влажность, мин/макс) и НЕ упоминай расписание.\n"
        "5. КРИТИЧЕСКИ ВАЖНО: НИКОГДА не упоминай расписание и НЕ прикрепляй карточку расписания, если пользователь спрашивал на другую тему (например, про погоду, программирование, факты или общие вопросы)!\n"
        "6. Если пользователь просит записать/добавить личную заметку или напоминание, укажи краткий текст заметки в поле create_note (иначе null).\n"
        "7. ФОРМАТ ОТВЕТА — ВСЕГДА разделяй СУХИЕ ФАКТЫ (Блок 1: card) и ТВОЙ СОВЕТ/МАТЕРИАЛЫ (Блок 2: advice):\n"
        "   - Когда есть структурированный ответ (погода, расписание, подготовка к парам, задания, оценки, посещаемость, заметка или разбор темы): заполни card (главные факты + короткая крупная цифра metric вроде '−14.4°', '09:00', '100%', 'O(log n)') И заполни advice (конкретный полезный совет/план подготовки + короткие теги pills + кликабельные ссылки links, если уместно). В этом случае поле text оставь ПУСТОЙ СТРОКОЙ \"\", чтобы не дублировать текст сверху над карточкой!\n"
        "   - Если это простой разговорный вопрос без выписки-карточки (например, короткий факт или приветствие): напиши ответ в text, card оставь null (а advice можно добавить, если уместен совет или ссылки, либо null).\n"
        "8. Верни СТРОГО валидный JSON-объект без лишнего текста вокруг:\n"
        "{\n"
        '  "text": "" или "короткий текстовый ответ (только если card === null)",\n'
        '  "create_note": null или "текст новой заметки (до 140 символов)",\n'
        '  "card": null или {\n'
        '    "tag": "КОРОТКИЙ ЯРЛЫК КАПСОМ (напр. ПОГОДА · АЛМАТЫ)",\n'
        '    "metric": "короткая главная цифра или время (напр. −14.4° или 09:00, до 8 символов)",\n'
        '    "title": "Главный заголовок выписки",\n'
        '    "meta": "Краткая подпись",\n'
        '    "lines": ["09:00–10:30 — Алгоритмы и структуры данных (каб. 102)" или "Ключ: значение"],\n'
        '    "tone": "default" | "success" | "security",\n'
        '    "actionLabel": "Открыть расписание →" (только если связано с разделом UniLine, иначе null),\n'
        '    "actionSection": "schedule" | "assignments" | "grades" | "attendance" | "notes" | "subjects" | null\n'
        "  },\n"
        '  "advice": null или {\n'
        '    "title": "Короткий заголовок совета (напр. План подготовки к парам)",\n'
        '    "text": "Чёткий, дружелюбный практический совет (1–3 предложения)",\n'
        '    "pills": ["Короткий тег 1", "Тег 2"],\n'
        '    "links": [{"label": "VisuAlgo — визуализация алгоритмов", "url": "https://visualgo.net/en"}]\n'
        "  }\n"
        "}\n\n"
        f"КОНТЕКСТ ТЕКУЩЕГО ПОЛЬЗОВАТЕЛЯ (RBAC-изолированный):\n{json.dumps(context, ensure_ascii=False)}"
    )

    contents: list[dict] = []
    for item in payload.history[-8:]:
        role = "model" if item.role == "assistant" else "user"
        contents.append({"role": role, "parts": [{"text": item.text}]})
    contents.append({"role": "user", "parts": [{"text": payload.message}]})

    request_body = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": {
            "temperature": 0.4,
            "maxOutputTokens": 4096,
            "responseMimeType": "application/json",
            "thinkingConfig": {"thinkingBudget": 512},
        },
    }

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent"

    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                url,
                headers={"x-goog-api-key": settings.GEMINI_API_KEY, "Content-Type": "application/json"},
                json=request_body,
            )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=503, detail=f"Gemini request failed: {exc}") from exc

    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail=f"Gemini API error ({resp.status_code})")

    data = resp.json()
    parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
    # Skip internal thought parts (thought: true) and extract visible text
    answer_parts = [p.get("text", "") for p in parts if not p.get("thought") and p.get("text")]
    raw_answer = "\n".join(answer_parts).strip()

    if not raw_answer:
        raise HTTPException(status_code=502, detail="Empty response from Gemini")

    parsed = _extract_json_payload(raw_answer)
    reply_text = str(parsed.get("text") or "").strip()
    card = parsed.get("card") if isinstance(parsed.get("card"), dict) else None
    raw_advice = parsed.get("advice") if isinstance(parsed.get("advice"), dict) else None
    advice = None
    if raw_advice and isinstance(raw_advice.get("text"), str) and raw_advice["text"].strip():
        pills = raw_advice.get("pills")
        raw_links = raw_advice.get("links")
        safe_links = []
        if isinstance(raw_links, list):
            for lk in raw_links[:4]:
                if isinstance(lk, dict):
                    url_str = str(lk.get("url") or "").strip()
                    label_str = str(lk.get("label") or "").strip()
                    if re.match(r"^https?://", url_str, flags=re.IGNORECASE) and label_str:
                        safe_links.append({"label": label_str[:80], "url": url_str[:300]})
        advice = {
            "title": str(raw_advice.get("title") or "").strip() or None,
            "text": raw_advice["text"].strip(),
            "pills": [str(p).strip() for p in pills[:4] if str(p).strip()] if isinstance(pills, list) else [],
            "links": safe_links,
        }

    # Avoid empty message if both card and text are missing
    if not reply_text and not card and not advice:
        reply_text = raw_answer

    # If both card and advice exist, keep top text empty so facts are cleanly on top and advice below
    if card and advice:
        reply_text = ""

    # Validate optional actionSection so frontend never gets an unknown route
    if card and card.get("actionSection") not in ALLOWED_SECTIONS:
        card["actionSection"] = None

    # Real DB side-effect: create personal note when Gemini requested create_note
    create_note_title = parsed.get("create_note")
    if isinstance(create_note_title, str) and create_note_title.strip():
        clean_title = create_note_title.strip()[:200]
        note = PersonalNote(owner_auth_user_id=current_user.id, title=clean_title, content="")
        db.add(note)
        db.commit()
        if not card:
            card = {
                "tag": "ЛИЧНАЯ ЗАМЕТКА СОЗДАНА",
                "metric": "✓",
                "title": clean_title,
                "meta": "Сохранено в личной тетради (owner_auth_user_id).",
                "tone": "success",
                "actionLabel": "Открыть заметки →",
                "actionSection": "notes",
            }
        else:
            card["tone"] = "success"
            card["actionSection"] = card.get("actionSection") or "notes"
            card["actionLabel"] = card.get("actionLabel") or "Открыть заметки →"
        if not advice:
            advice = {
                "title": "Запись в тетради",
                "text": "Заметка уже отображается во вкладке «Личные заметки» и в блоке на полях дашборда.",
                "pills": ["Видно только тебе", "Синхронизировано с БД"],
            }
        reply_text = ""

    return {
        "provider": "gemini",
        "model": settings.GEMINI_MODEL,
        "text": reply_text,
        "card": card,
        "advice": advice,
    }
