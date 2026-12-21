import type { Lang } from "./translations";

type LocalizedEntry = Record<Lang, string>;

const SUBJECT_BY_CODE: Record<string, LocalizedEntry> = {
  MATH101: {
    ru: "Высшая математика",
    kk: "Жоғары математика",
    en: "Higher Mathematics",
  },
  CS201: {
    ru: "Программирование на Kotlin",
    kk: "Kotlin тілінде бағдарламалау",
    en: "Kotlin Programming",
  },
  PHYS102: {
    ru: "Физика",
    kk: "Физика",
    en: "Physics",
  },
  ENG105: {
    ru: "Английский язык (IT)",
    kk: "Ағылшын тілі (IT)",
    en: "English for IT",
  },
  CS202: {
    ru: "Алгоритмы и структуры данных",
    kk: "Алгоритмдер және деректер құрылымдары",
    en: "Algorithms & Data Structures",
  },
  DB301: {
    ru: "Базы данных PostgreSQL",
    kk: "PostgreSQL деректер қоры",
    en: "PostgreSQL Databases",
  },
  NET302: {
    ru: "Компьютерные сети",
    kk: "Компьютерлік желілер",
    en: "Computer Networks",
  },
  OS303: {
    ru: "Операционные системы",
    kk: "Операциялық жүйелер",
    en: "Operating Systems",
  },
  WEB304: {
    ru: "Веб-разработка React & TS",
    kk: "React & TS веб-әзірлеу",
    en: "Web Development (React & TS)",
  },
  SEC305: {
    ru: "Криптография и защита",
    kk: "Криптография және ақпаратты қорғау",
    en: "Cryptography & Security",
  },
  AI401: {
    ru: "Машинное обучение",
    kk: "Машиналық оқыту",
    en: "Machine Learning",
  },
  ARCH402: {
    ru: "Архитектура ПО",
    kk: "БҚ архитектурасы",
    en: "Software Architecture",
  },
  PROB201: {
    ru: "Теория вероятностей",
    kk: "Ықтималдықтар теориясы",
    en: "Probability Theory",
  },
  DM104: {
    ru: "Дискретная математика",
    kk: "Дискретті математика",
    en: "Discrete Mathematics",
  },
  PM308: {
    ru: "Управление IT-проектами",
    kk: "IT-жобаларды басқару",
    en: "IT Project Management",
  },
};

const SUBJECT_BY_RU_NAME: Record<string, LocalizedEntry> = Object.values(SUBJECT_BY_CODE).reduce(
  (acc, entry) => {
    acc[entry.ru.toLowerCase()] = entry;
    return acc;
  },
  {} as Record<string, LocalizedEntry>,
);

const LESSON_TYPES: Record<string, LocalizedEntry> = {
  LECTURE: { ru: "Лекция", kk: "Дәріс", en: "Lecture" },
  PRACTICE: { ru: "Практика", kk: "Тәжірибе", en: "Practice" },
  LAB: { ru: "Лабораторная", kk: "Зертханалық", en: "Lab" },
  SEMINAR: { ru: "Семинар", kk: "Семинар", en: "Seminar" },
  EXAM: { ru: "Экзамен", kk: "Емтихан", en: "Exam" },
  "ЛЕКЦИЯ": { ru: "Лекция", kk: "Дәріс", en: "Lecture" },
  "ПРАКТИКА": { ru: "Практика", kk: "Тәжірибе", en: "Practice" },
  "ЛАБОРАТОРНАЯ": { ru: "Лабораторная", kk: "Зертханалық", en: "Lab" },
  "СЕМИНАР": { ru: "Семинар", kk: "Семинар", en: "Seminar" },
};

const ROOM_TYPES: Record<string, LocalizedEntry> = {
  LECTURE_HALL: { ru: "Лекционный зал", kk: "Дәріс залы", en: "Lecture Hall" },
  COMPUTER_LAB: { ru: "Компьютерный класс", kk: "Компьютерлік зертхана", en: "Computer Lab" },
  SEMINAR_ROOM: { ru: "Семинарская", kk: "Семинар кабинеті", en: "Seminar Room" },
  PHYSICS_LAB: { ru: "Физическая лаборатория", kk: "Физика зертханасы", en: "Physics Lab" },
  OFFICE: { ru: "Кабинет", kk: "Кабинет", en: "Office" },
};

const ORG_NAMES: Record<string, LocalizedEntry> = {
  "факультет информационных технологий": {
    ru: "Факультет информационных технологий",
    kk: "Ақпараттық технологиялар факультеті",
    en: "Faculty of Information Technology",
  },
  "факультет инженерии и естественных наук": {
    ru: "Факультет инженерии и естественных наук",
    kk: "Инженерия және жаратылыстану ғылымдары факультеті",
    en: "Faculty of Engineering & Natural Sciences",
  },
  "кафедра программной инженерии": {
    ru: "Кафедра программной инженерии",
    kk: "Бағдарламалық инженерия кафедрасы",
    en: "Department of Software Engineering",
  },
  "кафедра информационных систем и иб": {
    ru: "Кафедра информационных систем и ИБ",
    kk: "Ақпараттық жүйелер және АҚ кафедрасы",
    en: "Department of Information Systems & Security",
  },
  "кафедра высшей математики и физики": {
    ru: "Кафедра высшей математики и физики",
    kk: "Жоғары математика және физика кафедрасы",
    en: "Department of Higher Mathematics & Physics",
  },
  "software engineering": {
    ru: "Программная инженерия",
    kk: "Бағдарламалық инженерия",
    en: "Software Engineering",
  },
  "information systems": {
    ru: "Информационные системы",
    kk: "Ақпараттық жүйелер",
    en: "Information Systems",
  },
  cybersecurity: {
    ru: "Кибербезопасность",
    kk: "Киберқауіпсіздік",
    en: "Cybersecurity",
  },
  "applied mathematics": {
    ru: "Прикладная математика",
    kk: "Қолданбалы математика",
    en: "Applied Mathematics",
  },
};

const EXACT_PHRASES: Record<string, LocalizedEntry> = {
  "выполнить практическое задание согласно методическим указаниям и прикрепить отчет в pdf.": {
    ru: "Выполнить практическое задание согласно методическим указаниям и прикрепить отчет в PDF.",
    kk: "Әдістемелік нұсқаулыққа сәйкес практикалық тапсырманы орындап, PDF есепті тіркеңіз.",
    en: "Complete the practical task following the lab guidelines and attach a PDF report.",
  },
  "отличная работа!": {
    ru: "Отличная работа!",
    kk: "Тамаша жұмыс!",
    en: "Excellent work!",
  },
  "хороший результат.": {
    ru: "Хороший результат.",
    kk: "Жақсы нәтиже.",
    en: "Good result.",
  },
  "старший преподаватель": {
    ru: "Старший преподаватель",
    kk: "Аға оқытушы",
    en: "Senior Lecturer",
  },
  "профессор": {
    ru: "Профессор",
    kk: "Профессор",
    en: "Professor",
  },
  "доцент": {
    ru: "Доцент",
    kk: "Доцент",
    en: "Associate Professor",
  },
  "преподаватель": {
    ru: "Преподаватель",
    kk: "Оқытушы",
    en: "Lecturer",
  },
};

function findSubjectEntry(name?: string | null, code?: string | null): LocalizedEntry | null {
  if (code) {
    const byCode = SUBJECT_BY_CODE[code.trim().toUpperCase()];
    if (byCode) return byCode;
  }
  if (name) {
    const byName = SUBJECT_BY_RU_NAME[name.trim().toLowerCase()];
    if (byName) return byName;
  }
  return null;
}

export function localizeSubject(name?: string | null, lang: Lang = "ru", code?: string | null): string {
  if (!name) return "";
  const entry = findSubjectEntry(name, code);
  return entry ? entry[lang] : name;
}

export function getSubjectSearchTokens(name?: string | null, code?: string | null): string {
  const entry = findSubjectEntry(name, code);
  if (!entry) return `${name || ""} ${code || ""}`.trim();
  return `${entry.ru} ${entry.kk} ${entry.en} ${code || ""}`.trim();
}

export function localizeLessonType(type?: string | null, lang: Lang = "ru"): string {
  if (!type) return "";
  const entry = LESSON_TYPES[type.trim().toUpperCase()];
  return entry ? entry[lang] : type;
}

export function localizeRoomType(type?: string | null, lang: Lang = "ru"): string {
  if (!type) return "";
  const entry = ROOM_TYPES[type.trim().toUpperCase()];
  return entry ? entry[lang] : type;
}

export function localizeBuilding(building?: string | null, lang: Lang = "ru"): string {
  if (!building) return "";
  const trimmed = building.trim();
  const match = trimmed.match(/^Корпус\s+(.+)$/i);
  if (!match) return trimmed;
  const suffix = match[1].trim();
  if (lang === "kk") return `${suffix} корпусы`;
  if (lang === "en") return `Building ${suffix}`;
  return `Корпус ${suffix}`;
}

export function localizeOrgName(name?: string | null, lang: Lang = "ru"): string {
  if (!name) return "";
  const entry = ORG_NAMES[name.trim().toLowerCase()];
  return entry ? entry[lang] : name;
}

export function localizeAssignmentTitle(title?: string | null, lang: Lang = "ru"): string {
  if (!title) return "";
  const labMatch = title.match(/^Лабораторная работа\s*#(\d+):\s*(.+)$/i);
  if (labMatch) {
    const num = labMatch[1];
    const subj = localizeSubject(labMatch[2], lang);
    if (lang === "kk") return `Зертханалық жұмыс #${num}: ${subj}`;
    if (lang === "en") return `Lab Work #${num}: ${subj}`;
    return `Лабораторная работа #${num}: ${subj}`;
  }
  return title;
}

export function localizeSeedText(text?: string | null, lang: Lang = "ru"): string {
  if (!text) return "";
  const trimmed = text.trim();
  const exact = EXACT_PHRASES[trimmed.toLowerCase()];
  if (exact) return exact[lang];

  const plannedMatch = trimmed.match(/^Плановое занятие по курсу\s+(.+)$/i);
  if (plannedMatch) {
    const subj = localizeSubject(plannedMatch[1], lang);
    if (lang === "kk") return `${subj} курсы бойынша жоспарлы сабақ`;
    if (lang === "en") return `Scheduled class for ${subj}`;
    return `Плановое занятие по курсу ${subj}`;
  }

  return text;
}
