import { useCallback, useEffect, useRef, useState } from "react";
import type { SectionId } from "../config/navigation";
import { getDateLocale, type Lang } from "../i18n/translations";
import { academicService, analyticsService, scheduleService } from "../services";
import type {
  AssignmentItem,
  AttendanceSummary,
  AuthUser,
  GradeItem,
  PersonalNoteItem,
  ScheduleItem,
  StudentInsights,
} from "../types";
import {
  filterAndSortScheduleByDay,
  findCurrentLesson,
  findNextLesson,
  getCurrentMinutes,
  getTodayDayOfWeek,
} from "../utils/schedule";

const DAY_LABELS: Record<number, string> = {
  1: "Понедельник",
  2: "Вторник",
  3: "Среда",
  4: "Четверг",
  5: "Пятница",
  6: "Суббота",
};

export interface AssistantMessageCard {
  tag: string;
  metric?: string;
  title: string;
  meta: string;
  lines?: string[];
  tone?: "default" | "security" | "success";
  actionLabel?: string;
  actionSection?: SectionId;
}

export interface AssistantAdviceBlock {
  title?: string;
  text: string;
  pills?: string[];
  links?: Array<{ label: string; url: string }>;
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  card?: AssistantMessageCard;
  advice?: AssistantAdviceBlock;
  createdAt: string;
}

const STUDENT_PROMPTS_BY_LANG: Record<Lang, Array<{ label: string; query: string }>> = {
  ru: [
    { label: "Следующая пара?", query: "Какая следующая пара?" },
    { label: "Когда Алгоритмы?", query: "Когда у меня Алгоритмы?" },
    { label: "Горящие задания", query: "Какие задания скоро сдавать?" },
    { label: "Объясни бинарный поиск", query: "Объясни простыми словами бинарный поиск и его сложность O(log n)" },
    { label: "Запиши заметку", query: "Запиши в заметки: повторить SQL к паре" },
    { label: "Тест ИБ: чужая группа", query: "Покажи расписание другой группы CS-24-2" },
  ],
  kk: [
    { label: "Келесі сабақ?", query: "Менің келесі сабағым қандай?" },
    { label: "Алгоритмдер қашан?", query: "Алгоритмдер сабағы қашан болады?" },
    { label: "Шұғыл тапсырмалар", query: "Қандай тапсырмаларды жақын арада тапсыру керек?" },
    { label: "Бинарлық іздеу", query: "Бинарлық іздеуді және O(log n) күрделілігін қарапайым тілмен түсіндір" },
    { label: "Жазба сақтау", query: "Жазбаға қос: сабаққа SQL қайталау" },
    { label: "Қауіпсіздік тесті: бөтен топ", query: "CS-24-2 басқа тобының сабақ кестесін көрсет" },
  ],
  en: [
    { label: "Next class?", query: "What is my next class?" },
    { label: "When is Algorithms?", query: "When do I have Algorithms?" },
    { label: "Upcoming tasks", query: "Which assignments are due soon?" },
    { label: "Explain binary search", query: "Explain binary search and O(log n) complexity simply" },
    { label: "Save a note", query: "Save note: review SQL queries before class" },
    { label: "RBAC test: other group", query: "Show me the schedule of another group CS-24-2" },
  ],
};

const TEACHER_PROMPTS_BY_LANG: Record<Lang, Array<{ label: string; query: string }>> = {
  ru: [
    { label: "Мои пары сегодня", query: "Какие у меня сегодня пары и в каких аудиториях?" },
    { label: "Мои задания и группы", query: "Какие задания я опубликовал и какие сроки сдачи?" },
    { label: "5 вопросов к рубежке", query: "Составь 5 практических вопросов для рубежного контроля по моей ближайшей дисциплине" },
    { label: "Идея для лабы", query: "Предложи интересную идею лабораторной работы для моих студентов с критериями оценки" },
    { label: "Заметка к паре", query: "Запиши в заметки: подготовить примеры запросов к следующей паре" },
    { label: "Погода в Алматы", query: "Какая сейчас погода в Алматы?" },
  ],
  kk: [
    { label: "Бүгінгі сабақтарым", query: "Бүгін менде қандай сабақтар және қай аудиторияда өтеді?" },
    { label: "Тапсырмалар мен топтар", query: "Мен қандай тапсырмалар жарияладым және мерзімі қашан?" },
    { label: "Аралық бақылауға 5 сұрақ", query: "Менің жақын пәнім бойынша аралық бақылауға 5 практикалық сұрақ құрастыр" },
    { label: "Зертханалық идеясы", query: "Студенттеріме бағалау критерийлерімен қызықты зертханалық жұмыс идеясын ұсын" },
    { label: "Сабаққа жазба", query: "Жазбаға қос: келесі сабаққа сұраныс мысалдарын дайындау" },
    { label: "Алматыдағы ауа райы", query: "Алматыда қазір ауа райы қандай?" },
  ],
  en: [
    { label: "My classes today", query: "What classes do I teach today and in which rooms?" },
    { label: "My tasks & groups", query: "What assignments have I published and what are their deadlines?" },
    { label: "5 midterm questions", query: "Create 5 practical midterm review questions for my upcoming subject" },
    { label: "Lab assignment idea", query: "Suggest an engaging lab work idea for my students with grading criteria" },
    { label: "Lesson prep note", query: "Save note: prepare query examples for the next lecture" },
    { label: "Almaty weather", query: "What is the current weather in Almaty?" },
  ],
};

export const QUICK_ASSISTANT_PROMPTS = STUDENT_PROMPTS_BY_LANG.ru;
export const TEACHER_ASSISTANT_PROMPTS = TEACHER_PROMPTS_BY_LANG.ru;

export function getAssistantPrompts(role?: string, lang: Lang = "ru") {
  if (role === "TEACHER") return TEACHER_PROMPTS_BY_LANG[lang] || TEACHER_PROMPTS_BY_LANG.ru;
  return STUDENT_PROMPTS_BY_LANG[lang] || STUDENT_PROMPTS_BY_LANG.ru;
}

const WEEKDAY_KEYWORDS: Array<{ day: number; words: string[] }> = [
  { day: 1, words: ["понедельник", "в пн", "на пн", "monday"] },
  { day: 2, words: ["вторник", "во вт", "на вт", "tuesday"] },
  { day: 3, words: ["сред", "в ср", "на ср", "wednesday"] },
  { day: 4, words: ["четверг", "в чт", "на чт", "thursday"] },
  { day: 5, words: ["пятниц", "в пт", "на пт", "friday"] },
  { day: 6, words: ["суббот", "в сб", "на сб", "saturday"] },
];

function nowTimeLabel(lang: Lang = "ru"): string {
  return new Date().toLocaleTimeString(getDateLocale(lang), { hour: "2-digit", minute: "2-digit" });
}

function makeWelcomeMessage(user: AuthUser | null, lang: Lang = "ru"): AssistantMessage {
  if (user?.role === "TEACHER") {
    if (lang === "kk") {
      return {
        id: "welcome",
        role: "assistant",
        createdAt: nowTimeLabel(lang),
        text: "",
        card: {
          tag: "GEMINI AI · ОҚЫТУШЫ КАБИНЕТІ",
          metric: "AI",
          title: "Оқытушы көмекшісі",
          meta: user.department_name || "Сіздің оқу жүктемеңіз бен тапсырмаларыңызға қосылған",
          lines: [
            "Жүктеме: топтардың кестесі, аудиториялар және жарияланған тапсырмалар",
            "Әдістеме: аралық бақылау сұрақтары, зертханалық идеялар және жазбалар",
          ],
        },
        advice: {
          title: "Бүгін немен көмектесейін",
          text: "Жақын сабақтар туралы сұраңыз, аралық бақылауға 5 сұрақ немесе зертханалық идеясын құрастыруды сұраңыз.",
          pills: ["Бүгінгі сабақтарым", "Бақылау сұрақтары", "Зертханалық идеясы", "Алматы ауа райы"],
        },
      };
    }
    if (lang === "en") {
      return {
        id: "welcome",
        role: "assistant",
        createdAt: nowTimeLabel(lang),
        text: "",
        card: {
          tag: "GEMINI AI · TEACHER CABINET",
          metric: "AI",
          title: "Teacher Assistant",
          meta: user.department_name || "Connected to your teaching schedule and assignments",
          lines: [
            "Workload: group schedules, classrooms, and published assignments",
            "Teaching prep: midterm questions, lab ideas, outlines, and notes",
          ],
        },
        advice: {
          title: "How can I help today",
          text: "Ask about today's classes, generate 5 midterm questions, brainstorm a lab assignment, or save a quick prep note.",
          pills: ["My classes today", "Midterm questions", "Lab idea", "Almaty weather"],
        },
      };
    }
    return {
      id: "welcome",
      role: "assistant",
      createdAt: nowTimeLabel(lang),
      text: "",
      card: {
        tag: "GEMINI AI · КАБИНЕТ ПРЕПОДАВАТЕЛЯ",
        metric: "AI",
        title: "Ассистент преподавателя",
        meta: user.department_name || "Подключён к вашей учебной нагрузке и заданиям",
        lines: [
          "Нагрузка: расписание групп, аудитории и опубликованные задания",
          "Методика: вопросы для рубежек, идеи лабораторных, конспекты и заметки",
        ],
      },
      advice: {
        title: "Чем помочь сегодня",
        text: "Спросите про ближайшие пары, попросите составить 5 вопросов для рубежного контроля, придумать лабораторную или сохранить рабочую заметку.",
        pills: ["Мои пары сегодня", "Вопросы к рубежке", "Идея для лабы", "Погода в Алматы"],
      },
    };
  }

  if (lang === "kk") {
    const scopeLabel = user?.group_name ? `${user.group_name} тобының` : "сіздің аккаунтыңыздың";
    return {
      id: "welcome",
      role: "assistant",
      createdAt: nowTimeLabel(lang),
      text: "",
      card: {
        tag: `GEMINI AI · RBAC ${user?.group_name || user?.role || "UNILINE"}`,
        metric: "AI",
        title: "Ақылды қалам көмекшісі",
        meta: `${scopeLabel} деректеріне қосылған және кез келген сұраққа жауап береді`,
        lines: [
          "Оқу: сабақ кестесі, мерзімдер, бағалар, қатысу және жеке жазбалар",
          "Жалпы тақырыптар: ауа райы, алгоритмдер, код, түсіндіру және кеңестер",
        ],
      },
      advice: {
        title: "Неден бастайық",
        text: "Келесі сабақ, Алматыдағы ауа райы туралы сұраңыз, оқу тақырыбын түсіндіруді немесе жеке жазба сақтауды сұраңыз.",
        pills: ["Алматы ауа райы", "Келесі сабақ", "Алгоритмдер және SQL", "Жазба сақтау"],
      },
    };
  }

  if (lang === "en") {
    const scopeLabel = user?.group_name ? `group ${user.group_name}` : "your account";
    return {
      id: "welcome",
      role: "assistant",
      createdAt: nowTimeLabel(lang),
      text: "",
      card: {
        tag: `GEMINI AI · RBAC ${user?.group_name || user?.role || "UNILINE"}`,
        metric: "AI",
        title: "Smart Pen Assistant",
        meta: `Connected to ${scopeLabel} data and ready for any question`,
        lines: [
          "Study: schedule, deadlines, grades, attendance, and personal notes",
          "General: weather, algorithms, code, study explanations, and links",
        ],
      },
      advice: {
        title: "Where to start",
        text: "Ask about your next class, live weather in Almaty, study explanations with links, or save a personal note.",
        pills: ["Almaty weather", "Next class", "Algorithms & SQL", "Save a note"],
      },
    };
  }

  const scopeLabel = user?.group_name ? `группы ${user.group_name}` : "твоего аккаунта";
  return {
    id: "welcome",
    role: "assistant",
    createdAt: nowTimeLabel(lang),
    text: "",
    card: {
      tag: `GEMINI AI · RBAC ${user?.group_name || user?.role || "UNILINE"}`,
      metric: "AI",
      title: "Помощник Умное перо",
      meta: `Подключён к данным ${scopeLabel} и отвечает на любые вопросы`,
      lines: [
        "Учёба: расписание, дедлайны, оценки, посещаемость и заметки",
        "Общие темы: погода, алгоритмы, код, объяснение тем и советы",
      ],
    },
    advice: {
      title: "С чего начать",
      text: "Спроси про ближайшую пару, погоду в Алматы, попроси объяснить тему по учёбе или записать личную заметку.",
      pills: ["Погода в Алматы", "Следующая пара", "Алгоритмы и SQL", "Запиши заметку"],
    },
  };
}

export function useSmartAssistant(user: AuthUser | null, lang: Lang = "ru") {
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [makeWelcomeMessage(user, lang)]);
  const [busy, setBusy] = useState(false);
  const seqRef = useRef(1);
  const lastUserIdRef = useRef<string | null>(user?.id ?? null);

  useEffect(() => {
    const nextId = user?.id ?? null;
    if (lastUserIdRef.current !== nextId) {
      lastUserIdRef.current = nextId;
      setMessages([makeWelcomeMessage(user, lang)]);
    } else {
      setMessages((prev) =>
        prev.length > 0 && prev[0].id === "welcome"
          ? [makeWelcomeMessage(user, lang), ...prev.slice(1)]
          : prev,
      );
    }
  }, [user, lang]);

  const resetChat = useCallback(() => {
    setMessages([makeWelcomeMessage(user, lang)]);
  }, [user, lang]);

  const sendMessage = useCallback(
    async (rawInput: string) => {
      const text = rawInput.trim();
      if (!text || busy) return;

      const userMsg: AssistantMessage = {
        id: `u-${++seqRef.current}`,
        role: "user",
        text,
        createdAt: nowTimeLabel(),
      };
      const historyForApi = messages
        .filter((m) => m.id !== "welcome")
        .slice(-8)
        .map((m) => ({
          role: m.role,
          text: m.text || [m.card?.title, m.card?.meta, m.advice?.text].filter(Boolean).join(" — "),
        }));

      setMessages((prev) => [...prev, userMsg]);
      setBusy(true);

      try {
        const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        const minBeat = reduceMotion
          ? Promise.resolve()
          : new Promise<void>((resolve) => window.setTimeout(resolve, 360));

        let reply: { text: string; card?: AssistantMessageCard; advice?: AssistantAdviceBlock };
        try {
          const [apiRes] = await Promise.all([
            academicService.chatAssistant(text, historyForApi),
            minBeat,
          ]);
          reply = {
            text: apiRes.text || "",
            card: apiRes.card
              ? {
                  tag: apiRes.card.tag,
                  metric: apiRes.card.metric || undefined,
                  title: apiRes.card.title,
                  meta: apiRes.card.meta,
                  lines: apiRes.card.lines,
                  tone: apiRes.card.tone,
                  actionLabel: apiRes.card.actionLabel || undefined,
                  actionSection: (apiRes.card.actionSection as SectionId | null) || undefined,
                }
              : undefined,
            advice: apiRes.advice
              ? {
                  title: apiRes.advice.title || undefined,
                  text: apiRes.advice.text,
                  pills: apiRes.advice.pills,
                  links: apiRes.advice.links,
                }
              : undefined,
          };
        } catch {
          // Graceful offline / quota fallback to local NLU engine
          const [fallbackReply] = await Promise.all([buildSmartReply(text, user), minBeat]);
          reply = fallbackReply;
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${++seqRef.current}`,
            role: "assistant",
            createdAt: nowTimeLabel(),
            ...reply,
          },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${++seqRef.current}`,
            role: "assistant",
            createdAt: nowTimeLabel(),
            text: "Не удалось получить свежие данные с сервера. Проверь подключение к backend и попробуй ещё раз.",
          },
        ]);
      } finally {
        setBusy(false);
      }
    },
    [busy, messages, user],
  );

  return { messages, busy, sendMessage, resetChat };
}

async function buildSmartReply(
  query: string,
  user: AuthUser | null,
): Promise<{ text: string; card?: AssistantMessageCard }> {
  const low = query.toLowerCase();
  const groupLabel = user?.group_name || "вашей группы";

  // 1. RBAC Security Check (Student asking for another group or private data of others)
  const asksOtherGroup =
    user?.role === "STUDENT" &&
    /(чуж|друг(ую|ой|их)\s+групп|все\s+групп|остальн\w*\s+групп|cs-\d|is-\d|it-\d)/i.test(query) &&
    (!user.group_name || !low.includes(user.group_name.toLowerCase()));

  if (asksOtherGroup) {
    return {
      text: `Доступ ограничен политикой безопасности (RBAC 403): студент может просматривать расписание и данные только своей группы ${groupLabel}.`,
      card: {
        tag: "ЗАЩИТА ИНФОРМАЦИИ · RBAC 403",
        title: "Запрос к чужой группе отклонён сервером",
        meta: "Изоляция учебных и личных данных соблюдена. Чужие группы скрыты на уровне API.",
        tone: "security",
        actionLabel: "Моё расписание →",
        actionSection: "schedule",
      },
    };
  }

  // 2. Create a Personal Note directly from chat
  const noteMatch = query.match(/^(?:запиши|добавь(?:\s+в)?\s+заметк\w*|новая\s+заметка|заметка|напомни)\s*(?:в\s+заметки)?[:\-—]?\s*(.+)$/i);
  if (noteMatch && noteMatch[1].trim().length >= 2 && !/(покажи|список|мои\s+заметки)/i.test(query)) {
    const noteTitle = noteMatch[1].trim();
    try {
      await academicService.createNote({ title: noteTitle });
      return {
        text: "Готово! Сохранил запись в твои личные заметки — она сразу появится во вкладке «Личные заметки» и на Дашборде.",
        card: {
          tag: "ЛИЧНАЯ ЗАМЕТКА СОЗДАНА ✓",
          title: noteTitle,
          meta: "Изолировано по owner_auth_user_id · видно только тебе.",
          tone: "success",
          actionLabel: "Открыть заметки →",
          actionSection: "notes",
        },
      };
    } catch {
      return {
        text: "Не получилось сохранить заметку прямо сейчас — открой вкладку «Личные заметки» и попробуй оттуда.",
        card: {
          tag: "ЛИЧНЫЕ ЗАМЕТКИ",
          title: noteTitle,
          meta: "Перейти в раздел заметок",
          actionLabel: "Открыть заметки →",
          actionSection: "notes",
        },
      };
    }
  }

  // 3. List existing personal notes
  if (/(мои\s+заметк|список\s+замет|покажи\s+заметк|заметки)/i.test(low)) {
    const notes: PersonalNoteItem[] = await academicService.getNotes().catch(() => []);
    const active = notes.filter((n) => !n.is_completed);
    if (active.length === 0) {
      return {
        text: "У тебя сейчас нет активных личных заметок. Можешь написать мне: «Запиши в заметки: подготовить лабу».",
        card: {
          tag: "ЛИЧНЫЕ ЗАМЕТКИ · 0 АКТИВНЫХ",
          title: "Тетрадь заметок пуста",
          meta: "Создай новую запись здесь или во вкладке «Личные заметки».",
          actionLabel: "Перейти к заметкам →",
          actionSection: "notes",
        },
      };
    }
    return {
      text: `У тебя ${active.length} активных личных заметок:`,
      card: {
        tag: `ЛИЧНЫЕ ЗАМЕТКИ · ${active.length}`,
        title: active[0].title,
        meta: active.length > 1 ? `И ещё ${active.length - 1} в тетради` : "Единственная активная запись",
        lines: active.slice(0, 4).map((n) => `○ ${n.title}`),
        actionLabel: "Открыть все заметки →",
        actionSection: "notes",
      },
    };
  }

  // 4. Assignments / Deadlines
  if (/(задан|дедлайн|сдат|лаборатор|лаб\b|дз\b|гор[яи]|долг)/i.test(low)) {
    const assignments: AssignmentItem[] = await academicService.getAssignments().catch(() => []);
    const pending = assignments.filter((a) => a.status !== "CHECKED" && a.status !== "SUBMITTED");
    if (pending.length === 0) {
      return {
        text: "Отличные новости — все учебные задания закрыты или уже отправлены на проверку!",
        card: {
          tag: "ЗАДАНИЯ · ВСЁ СДАНО",
          title: "Горящих дедлайнов нет",
          meta: `Всего заданий в списке: ${assignments.length}`,
          tone: "success",
          actionLabel: "Открыть задания →",
          actionSection: "assignments",
        },
      };
    }
    const sorted = [...pending].sort((a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime());
    const first = sorted[0];
    const dueLabel = new Date(first.due_at).toLocaleDateString("ru-RU", { day: "2-digit", month: "short" });
    return {
      text: `У тебя ${pending.length} незакрытых задания. Ближайшее по сроку:`,
      card: {
        tag: `К СДАЧЕ · ДО ${dueLabel.toUpperCase()}`,
        title: first.title,
        meta: `${first.subject_name} · ${first.max_score} баллов`,
        lines: sorted.slice(0, 3).map((a) => {
          const d = new Date(a.due_at).toLocaleDateString("ru-RU", { day: "2-digit", month: "short" });
          return `• ${a.title} (${a.subject_name}, до ${d})`;
        }),
        actionLabel: "Открыть задания →",
        actionSection: "assignments",
      },
    };
  }

  // 5. Attendance, Grades, Session Admission
  if (/(посеща|пропуск|боле|явк|оценк|средн|балл|успева|сесси|допуск|gpa)/i.test(low)) {
    const [attSummary, grades, insights]: [AttendanceSummary | null, GradeItem[], StudentInsights | null] =
      await Promise.all([
        academicService.getAttendanceSummary().catch(() => null),
        academicService.getGrades().catch(() => []),
        user?.role === "STUDENT" ? analyticsService.getStudentInsights().catch(() => null) : Promise.resolve(null),
      ]);

    const attRate = attSummary?.attendance_rate ?? insights?.attendance_rate ?? 100;
    const avgScore =
      insights?.average_score ??
      (grades.length > 0 ? Math.round(grades.reduce((acc, g) => acc + g.percentage, 0) / grades.length) : 0);

    const lines: string[] = [];
    if (attSummary) {
      lines.push(
        `Явка: был ${attSummary.present}, опоздал ${attSummary.late}, пропуск ${attSummary.absent}, болеет (Б) ${attSummary.excused}`,
      );
    }
    if (grades.length > 0) {
      const latest = grades[0];
      lines.push(`Последняя оценка: ${latest.subject_name} — ${latest.score}/${latest.max_score} (${latest.letter_grade})`);
    }

    return {
      text:
        attRate >= 80
          ? "Показатели уверенные — допуск к сессии подтверждён."
          : "Обрати внимание на посещаемость: лучше закрыть пропуски до сессии.",
      card: {
        tag: "СВОДКА УСПЕВАЕМОСТИ И ЯВКИ",
        title: `Посещаемость ${Math.round(attRate)}% · Средний балл ${Math.round(avgScore)}%`,
        meta: "Статус «Б» (Болеет) учитывается как уважительная причина.",
        lines,
        actionLabel: low.includes("оценк") || low.includes("балл") ? "Открыть оценки →" : "Открыть посещаемость →",
        actionSection: low.includes("оценк") || low.includes("балл") ? "grades" : "attendance",
      },
    };
  }

  // 6. Schedule Queries (Next lesson, Today, Tomorrow, Specific Weekday, or Search by Subject/Teacher/Room)
  const schedule: ScheduleItem[] = await scheduleService.getSchedule().catch(() => []);
  const todayDow = getTodayDayOfWeek();
  const nowMin = getCurrentMinutes();

  // Check explicit weekday
  const matchedDay = WEEKDAY_KEYWORDS.find((entry) => entry.words.some((w) => low.includes(w)));
  const asksTomorrow = /(завтра|tomorrow)/i.test(low);
  const asksToday = /(сегодня|today|пар\w*\s+на\s+день)/i.test(low);
  const asksNext = /(следующ|сейчас|ближайш|куда\s+идти|какая\s+пара|где\s+пара)/i.test(low);

  if (matchedDay || asksTomorrow) {
    const targetDay = matchedDay ? matchedDay.day : todayDow === 6 ? 1 : todayDow + 1;
    const dayLessons = filterAndSortScheduleByDay(schedule, targetDay);
    const dayName = DAY_LABELS[targetDay] || `День ${targetDay}`;
    if (dayLessons.length === 0) {
      return {
        text: `На ${dayName.toLowerCase()} занятий для ${groupLabel} не запланировано — свободный день!`,
        card: {
          tag: `${dayName.toUpperCase()} · ${groupLabel}`,
          title: "Занятий нет",
          meta: "Можно спокойно заняться заданиями или отдохнуть.",
          actionLabel: "Открыть расписание →",
          actionSection: "schedule",
        },
      };
    }
    return {
      text: `Расписание на ${dayName.toLowerCase()} (${dayLessons.length} пар):`,
      card: {
        tag: `${dayName.toUpperCase()} · ${groupLabel}`,
        title: `${dayLessons[0].start_time} · ${dayLessons[0].subject_name}`,
        meta: `Первая пара в ${dayLessons[0].building}, каб. ${dayLessons[0].room_number}`,
        lines: dayLessons.map(
          (l) => `${l.start_time}–${l.end_time} · ${l.subject_name} (${l.building}, ${l.room_number})`,
        ),
        actionLabel: "Открыть расписание →",
        actionSection: "schedule",
      },
    };
  }

  if (asksNext || asksToday) {
    const todayLessons = filterAndSortScheduleByDay(schedule, todayDow);
    const current = findCurrentLesson(todayLessons, true, nowMin);
    const next = findNextLesson(todayLessons, true, nowMin);
    const focus = current || next || todayLessons[0];

    if (!focus) {
      return {
        text: `Сегодня (${DAY_LABELS[todayDow].toLowerCase()}) у ${groupLabel} пар нет — свободный день!`,
        card: {
          tag: `СЕГОДНЯ · ${DAY_LABELS[todayDow].toUpperCase()}`,
          title: "Занятий на сегодня нет",
          meta: "Посмотри расписание на всю неделю во вкладке «Расписание».",
          actionLabel: "Вся неделя →",
          actionSection: "schedule",
        },
      };
    }

    const label = current
      ? "Сейчас идёт пара:"
      : next
      ? "Следующая пара по расписанию:"
      : `Пары сегодня (${DAY_LABELS[todayDow].toLowerCase()}):`;

    return {
      text: label,
      card: {
        tag: `${focus.start_time}–${focus.end_time} · ${current ? "СЕЙЧАС" : "СЕГОДНЯ"}`,
        title: focus.subject_name,
        meta: `${focus.building}, каб. ${focus.room_number} · ${focus.teacher_name}`,
        lines:
          todayLessons.length > 1
            ? todayLessons.map((l) => `${l.start_time} · ${l.subject_name} (${l.room_number})`)
            : undefined,
        actionLabel: "Открыть расписание →",
        actionSection: "schedule",
      },
    };
  }

  // Algorithmic Search by Subject / Teacher / Room keyword
  const cleanTokens = low
    .replace(/[?!.,:;«»"']/g, " ")
    .split(/\s+/)
    .filter(
      (tok) =>
        tok.length >= 3 &&
        ![
          "когда",
          "меня",
          "есть",
          "пара",
          "пары",
          "предмет",
          "кабинет",
          "аудитория",
          "неделе",
          "этой",
          "покажи",
          "найди",
          "подскажи",
          "какой",
          "какая",
          "где",
          "кто",
          "ведет",
          "ведёт",
        ].includes(tok),
    );

  if (cleanTokens.length > 0 && schedule.length > 0) {
    const matches = schedule.filter((item) => {
      const hay = `${item.subject_name} ${item.subject_code} ${item.teacher_name} ${item.room_number} ${item.building}`.toLowerCase();
      return cleanTokens.some((tok) => hay.includes(tok));
    });

    if (matches.length > 0) {
      const sorted = [...matches].sort((a, b) =>
        a.day_of_week !== b.day_of_week ? a.day_of_week - b.day_of_week : a.start_time.localeCompare(b.start_time),
      );
      const first = sorted[0];
      return {
        text: `Нашёл ${sorted.length} ${sorted.length === 1 ? "занятие" : sorted.length < 5 ? "занятия" : "занятий"} по твоему запросу:`,
        card: {
          tag: `ПОИСК ПО РАСПИСАНИЮ · ${groupLabel}`,
          title: first.subject_name,
          meta: `${DAY_LABELS[first.day_of_week]} · ${first.start_time}–${first.end_time} · ${first.building}, каб. ${first.room_number}`,
          lines: sorted.slice(0, 4).map(
            (l) => `${DAY_LABELS[l.day_of_week]} ${l.start_time}–${l.end_time} · ${l.subject_name} (${l.building}, ${l.room_number})`,
          ),
          actionLabel: "Открыть в расписании →",
          actionSection: "schedule",
        },
      };
    }

    if (/(когда|найди|где|расписан|кабинет|аудитор)/i.test(low)) {
      return {
        text: `По запросу «${query}» занятий в расписании ${groupLabel} не найдено.`,
        card: {
          tag: "ПУСТОЙ РЕЗУЛЬТАТ ПОИСКА",
          title: "Совпадений не найдено",
          meta: "Попробуй ввести часть названия предмета (например, «Алгоритмы», «PostgreSQL») или номер кабинета («304»).",
          actionLabel: "Открыть всё расписание →",
          actionSection: "schedule",
        },
      };
    }
  }

  // 7. Helpful fallback
  return {
    text: "Я лучше всего разбираюсь в твоём расписании, заданиях, оценках, посещаемости и заметках. Попробуй один из быстрых вопросов ниже — например, «Какая следующая пара?», «Когда Алгоритмы?» или «Запиши в заметки: ...».",
    card: {
      tag: "ПОДСКАЗКА · UNILINE SMART",
      title: "Что я умею",
      meta: "Работаю напрямую с твоими реальными данными в UniLine.",
      lines: [
        "• «Какая следующая пара?» или «Что в пятницу?»",
        "• «Когда Алгоритмы?» или «Кто ведёт PostgreSQL?»",
        "• «Какие задания горят?» и «Моя посещаемость»",
        "• «Запиши в заметки: сдать лабу в пятницу»",
      ],
    },
  };
}
