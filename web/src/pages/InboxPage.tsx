import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { SelectField } from "../components/SelectField";
import { getDateLocale, type Lang } from "../i18n/translations";
import { localizeBuilding, localizeSubject } from "../i18n/academic";
import { academicService, getErrorMessage, scheduleService } from "../services";
import type { AnnouncementItem, NotificationItem } from "../types";

export type InboxTab = "NOTIFICATIONS" | "ANNOUNCEMENTS" | "ALL";

interface ParsedRoomNotif {
  roomNumber: string;
  building: string;
  subject: string;
  when: string;
  teacher: string;
  group: string;
  note?: string;
}

function parseRoomBookingNotif(title: string, body: string): ParsedRoomNotif | null {
  // Title pattern: "Аудитория 101 (Корпус A) · Базы данных PostgreSQL"
  const titleMatch = title.match(/^Аудитория\s+([^\s(]+)\s*\(([^)]+)\)\s*·\s*(.+)$/i);
  const roomFromTitle = titleMatch?.[1]?.trim() || "";
  const buildingFromTitle = titleMatch?.[2]?.trim() || "";
  const subjectFromTitle = titleMatch?.[3]?.trim() || "";

  // Format A (new structured multi-line format)
  if (/^Аудитория:/m.test(body) && /^Когда:/m.test(body)) {
    const getField = (key: string) => {
      const m = body.match(new RegExp(`^${key}:\\s*(.+)$`, "m"));
      return m ? m[1].trim() : "";
    };
    const roomLine = getField("Аудитория");
    const roomNumMatch = roomLine.match(/каб\.\s*([^\s,]+)/i);
    const bldgMatch = roomLine.match(/^([^,]+),/);
    return {
      roomNumber: roomFromTitle || roomNumMatch?.[1] || "",
      building: buildingFromTitle || bldgMatch?.[1]?.trim() || roomLine,
      subject: subjectFromTitle || title,
      when: getField("Когда"),
      teacher: getField("Преподаватель"),
      group: getField("Группа"),
      note: getField("Сообщение") || undefined,
    };
  }

  // Format B (legacy prose format already stored in DB)
  const legacy = body.match(
    /^Преподаватель\s+(.+?)\s+забронировал\(а\)\s+(.+?),\s*каб\.\s*([^\s]+)\s+на\s+(\d{2}\.\d{2}\.\d{4})\s*\(([^)]+)\)\s*для группы\s+([^\s·]+)\s*·\s*(.+?)\.\s*Сидим в каб\.[^!]*!(?:\s*Примечание:\s*(.+))?$/i,
  );
  if (legacy) {
    const rawNote = legacy[8]?.trim().replace(/([!?])\.$|(?<![.!?])\.$/, "$1").trim();
    return {
      teacher: legacy[1].trim(),
      building: legacy[2].trim(),
      roomNumber: legacy[3].trim(),
      when: `${legacy[4]} · ${legacy[5]}`,
      group: legacy[6].trim(),
      subject: legacy[7].trim(),
      note: rawNote || undefined,
    };
  }

  return null;
}

interface UnifiedInboxItem {
  id: string;
  rawId: string;
  kind: "NOTIF" | "ANN";
  title: string;
  body: string;
  created_at: string;
  author: string;
  tag: string;
  unread: boolean;
  roomMeta?: ParsedRoomNotif | null;
}

function formatShortDate(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(getDateLocale(lang), { day: "2-digit", month: "short" });
}

function formatFullDate(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(getDateLocale(lang), {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const InboxPage: React.FC<{ initialTab?: InboxTab }> = ({ initialTab = "NOTIFICATIONS" }) => {
  const { user, notify, t, lang } = useApp();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [activeTab, setActiveTab] = useState<InboxTab>(initialTab);
  const [search, setSearch] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Admin & Teacher publish announcement form
  const isTeacher = user?.role === "TEACHER";
  const canPublish = user?.role === "ADMIN" || isTeacher;
  const [showPublish, setShowPublish] = useState(false);
  const [annTitle, setAnnTitle] = useState("");
  const [annContent, setAnnContent] = useState("");
  const [teacherGroups, setTeacherGroups] = useState<Array<{ id: string; name: string }>>([]);
  const [targetGroupId, setTargetGroupId] = useState("");
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadAll = useCallback(() => {
    academicService
      .getNotifications()
      .then((res) => {
        setNotifications(res.items || []);
        setUnreadCount(res.unread_count ?? (res.items || []).filter((n) => !n.is_read).length);
      })
      .catch(() => {});
    academicService.getAnnouncements().then(setAnnouncements).catch(() => {});
  }, []);

  useEffect(() => {
    loadAll();
    if (isTeacher) {
      scheduleService
        .getSchedule()
        .then((slots) => {
          const map = new Map<string, string>();
          slots.forEach((s) => map.set(s.group_id, s.group_name));
          const list = Array.from(map.entries()).map(([id, name]) => ({ id, name }));
          setTeacherGroups(list);
          if (list.length > 0) setTargetGroupId((prev) => prev || list[0].id);
        })
        .catch(() => {});
    }
  }, [loadAll, isTeacher]);

  const unifiedNotifications = useMemo<UnifiedInboxItem[]>(
    () =>
      notifications.map((n) => {
        const roomMeta = parseRoomBookingNotif(n.title, n.body);
        const displayTitle = roomMeta
          ? `${t("colRoom")} ${roomMeta.roomNumber} (${localizeBuilding(roomMeta.building, lang)}) · ${localizeSubject(roomMeta.subject, lang)}`
          : n.title;
        const previewBody = roomMeta
          ? [
              roomMeta.when,
              roomMeta.teacher,
              roomMeta.note ? `«${roomMeta.note}»` : null,
            ]
              .filter(Boolean)
              .join(" · ")
          : n.body;
        return {
          id: `n:${n.id}`,
          rawId: n.id,
          kind: "NOTIF",
          title: displayTitle,
          body: previewBody,
          created_at: n.created_at,
          author: roomMeta?.teacher || "UniLine",
          tag: n.is_read ? t("statusRead") : t("statusNew"),
          unread: !n.is_read,
          roomMeta,
        };
      }),
    [notifications, t, lang]
  );

  const targetLabels = useMemo<Record<string, string>>(
    () => ({
      UNIVERSITY: t("targetUniversity"),
      FACULTY: t("targetFaculty"),
      SPECIALTY: t("targetSpecialty"),
      GROUP: t("groupLabel"),
    }),
    [t],
  );

  const unifiedAnnouncements = useMemo<UnifiedInboxItem[]>(
    () =>
      announcements.map((a) => ({
        id: `a:${a.id}`,
        rawId: a.id,
        kind: "ANN",
        title: a.title,
        body: a.content,
        created_at: a.created_at,
        author: a.author_name || "UniLine",
        tag: targetLabels[a.target_type] || a.target_type,
        unread: false,
      })),
    [announcements, targetLabels]
  );

  const pool = useMemo(() => {
    const base =
      activeTab === "NOTIFICATIONS"
        ? unifiedNotifications
        : activeTab === "ANNOUNCEMENTS"
        ? unifiedAnnouncements
        : [...unifiedNotifications, ...unifiedAnnouncements].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter((item) => `${item.title} ${item.body} ${item.author} ${item.tag}`.toLowerCase().includes(q));
  }, [activeTab, unifiedNotifications, unifiedAnnouncements, search]);

  useEffect(() => {
    if (pool.length === 0) {
      setSelectedKey(null);
      return;
    }
    if (!pool.some((item) => item.id === selectedKey)) {
      setSelectedKey(pool[0].id);
    }
  }, [pool, selectedKey]);

  const selected = useMemo(
    () => pool.find((item) => item.id === selectedKey) || pool[0] || null,
    [pool, selectedKey]
  );

  const handleSelectItem = async (item: UnifiedInboxItem) => {
    setSelectedKey(item.id);
    if (item.kind === "NOTIF" && item.unread) {
      setNotifications((prev) => prev.map((n) => (n.id === item.rawId ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        await academicService.markNotificationRead(item.rawId);
      } catch {
        // ignore silent mark-read failure
      }
    }
  };

  const handleReadAll = async () => {
    try {
      await academicService.markAllNotificationsRead();
      notify("Все уведомления прочитаны", "success");
      loadAll();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка обновления уведомлений"), "error");
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annContent.trim() || publishing) return;
    if (isTeacher && !targetGroupId) {
      notify("Выберите группу для объявления", "error");
      return;
    }
    setPublishing(true);
    try {
      await academicService.createAnnouncement({
        title: annTitle.trim(),
        content: annContent.trim(),
        target_type: isTeacher ? "GROUP" : "UNIVERSITY",
        target_id: isTeacher ? targetGroupId : undefined,
      });
      setAnnTitle("");
      setAnnContent("");
      setShowPublish(false);
      notify(isTeacher ? "Объявление отправлено группе" : "Объявление опубликовано", "success");
      setActiveTab("ANNOUNCEMENTS");
      loadAll();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка публикации объявления"), "error");
    } finally {
      setPublishing(false);
    }
  };

  const tabs: Array<{ id: InboxTab; label: string }> = [
    { id: "NOTIFICATIONS", label: `${t("notifications")} (${unreadCount})` },
    { id: "ANNOUNCEMENTS", label: `${t("announcements")} (${announcements.length})` },
    { id: "ALL", label: t("tabAllTogether") },
  ];

  return (
    <div className="space-y-5 pt-1">
      {/* Warm Notebook Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
            {unreadCount}
          </div>
          <div className="pb-0.5">
            <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">
              {t("inboxTitle")}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums text-[var(--muted)]">
              <span>{t("unreadLabel")}: {unreadCount}</span>
              <span>·</span>
              <span>{t("announcementsLabel")}: {announcements.length}</span>
              {unreadCount > 0 && (
                <>
                  <span>·</span>
                  <button
                    onClick={handleReadAll}
                    className="font-bold text-[var(--text)] underline transition hover:opacity-80"
                  >
                    {t("markAllRead")}
                  </button>
                </>
              )}
              {canPublish && (
                <>
                  <span>·</span>
                  <button
                    onClick={() => setShowPublish((s) => !s)}
                    className="inline-flex items-center gap-1 font-bold text-[var(--text)] underline transition hover:opacity-80"
                  >
                    <Plus className="h-3 w-3" /> {isTeacher ? t("announceToGroupBtn") : t("newAnnouncementBtn")}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Clean Wrapped Tabs — Zero Scrollbars, Always Highlighted */}
        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`border-b-2 px-3 py-2 text-xs transition ${
                  active
                    ? "rounded-t-lg border-[var(--text)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                    : "border-transparent font-medium text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quiet Underlined Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="flex min-w-[220px] flex-1 items-center gap-2">
          <span className="text-xs font-semibold text-[var(--muted)]">{t("searchLabel")}</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchInboxPlaceholder")}
            className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
          />
          {search.trim() && (
            <button
              onClick={() => setSearch("")}
              className="text-xs font-semibold text-[var(--muted)] transition hover:text-[var(--text)]"
            >
              {t("reset")}
            </button>
          )}
        </div>
        <span className="text-xs text-[var(--muted)]">{t("inboxPrivacyHint")}</span>
      </div>

      {/* Admin / Teacher Publish Form (when toggled) */}
      {canPublish && showPublish && (
        <form
          onSubmit={handlePublishAnnouncement}
          className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {isTeacher ? t("newGroupAnnHeader") : t("newUnivAnnHeader")}
            </span>
            <div className="flex items-center gap-2">
              {isTeacher && teacherGroups.length > 0 && (
                <SelectField
                  compact
                  align="right"
                  value={targetGroupId}
                  onChange={setTargetGroupId}
                  className="min-w-[140px]"
                  options={teacherGroups.map((g) => ({
                    value: g.id,
                    label: `${t("groupLabel")} ${g.name}`,
                  }))}
                />
              )}
              <button
                type="button"
                onClick={() => setShowPublish(false)}
                className="text-[var(--muted)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <input
            required
            value={annTitle}
            onChange={(e) => setAnnTitle(e.target.value)}
            placeholder={t("annTitlePlaceholder")}
            className="w-full border-b border-[var(--border-strong)] bg-transparent pb-1.5 text-sm font-bold text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
          />
          <textarea
            required
            rows={3}
            value={annContent}
            onChange={(e) => setAnnContent(e.target.value)}
            placeholder={t("annBodyPlaceholder")}
            className="w-full resize-none border-b border-[var(--border)] bg-transparent pb-2 text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={publishing}
              className="uni-btn-tea rounded-lg px-4 py-2 text-xs font-extrabold disabled:opacity-50"
            >
              {publishing ? t("publishingBtn") : t("publishBtn")}
            </button>
          </div>
        </form>
      )}

      {/* Main 8+4 Split: Inbox Sheet (Left) + Reading Margin Card (Right) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {activeTab === "NOTIFICATIONS"
                ? t("personalNotifications")
                : activeTab === "ANNOUNCEMENTS"
                ? t("universityAnnouncements")
                : t("allIncoming")}
            </span>
            <span className="text-xs tabular-nums text-[var(--muted)]">{pool.length} {t("entriesWord")}</span>
          </div>

          {pool.length === 0 ? (
            <div className="py-12 text-center">
              <div className="font-display text-base font-extrabold text-[var(--text)]">{t("noMessagesTitle")}</div>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {search.trim() ? t("noMatchesSub") : t("emptyTabHint")}
              </p>
              {search.trim() && (
                <button
                  onClick={() => setSearch("")}
                  className="mt-4 border-b border-[var(--text)] pb-0.5 text-xs font-bold text-[var(--text)]"
                >
                  {t("resetSearch")}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {pool.map((item) => {
                const isSel = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item)}
                    className={`group flex w-full items-start gap-4 text-left transition ${
                      item.kind === "NOTIF" && !item.unread && !isSel ? "opacity-75" : ""
                    }`}
                  >
                    <div
                      className={`w-14 shrink-0 pt-0.5 font-mono text-xs tabular-nums ${
                        isSel ? "text-[var(--text)]" : "text-[var(--muted)]"
                      }`}
                    >
                      <div className={isSel || item.unread ? "font-extrabold" : "font-semibold"}>
                        {formatShortDate(item.created_at, lang)}
                      </div>
                      <div className="opacity-75">
                        {item.kind === "ANN" ? t("shortPublic") : item.unread ? t("shortNew") : t("shortRead")}
                      </div>
                    </div>

                    <div
                      className="flex-1 border-l-2 pl-3.5 transition"
                      style={{
                        borderColor: isSel
                          ? "var(--text)"
                          : item.unread
                          ? "var(--mint)"
                          : "var(--border)",
                      }}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span
                          className={`text-sm font-bold leading-snug text-[var(--text)] ${
                            isSel ? "-mx-1.5 rounded bg-[var(--rose-bg)] px-1.5 py-0.5" : ""
                          }`}
                        >
                          {item.title}
                        </span>
                        <span
                          className="shrink-0 text-xs font-semibold"
                          style={{ color: item.unread ? "var(--mint)" : "var(--muted)" }}
                        >
                          {item.tag}
                        </span>
                      </div>
                      <div className="mt-1 line-clamp-1 text-xs text-[var(--muted)]">{item.body}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 4 Cols: Sticky Reading Card */}
        <div className="lg:sticky lg:top-5 lg:col-span-4">
          {selected ? (
            selected.roomMeta ? (
              /* Variant 1: Structured Pass + Green Tea Teacher Quote */
              <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <div className="flex items-start justify-between gap-3 bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--hero-muted)]">
                      {t("roomLabel")} · {selected.tag}
                    </div>
                    <h2 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--hero-text)]">
                      {localizeSubject(selected.roomMeta.subject, lang)}
                    </h2>
                  </div>
                  {selected.roomMeta.roomNumber && (
                    <span
                      className="shrink-0 rounded-lg px-2.5 py-1 font-mono text-sm font-extrabold"
                      style={{ backgroundColor: "rgba(197, 203, 131, 0.18)", color: "var(--tea)" }}
                    >
                      {selected.roomMeta.roomNumber}
                    </span>
                  )}
                </div>

                <div className="space-y-3.5 p-5 text-xs">
                  <div className="divide-y divide-dashed divide-[var(--border-strong)]">
                    <div className="flex justify-between gap-3 py-2 first:pt-0">
                      <span className="text-[var(--muted)]">{t("roomLabel")}</span>
                      <span className="text-right font-bold text-[var(--text)]">
                        {localizeBuilding(selected.roomMeta.building, lang)}, {t("cabShort")} {selected.roomMeta.roomNumber}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 py-2">
                      <span className="text-[var(--muted)]">{t("whenLabel")}</span>
                      <span className="font-mono font-bold tabular-nums text-[var(--text)]">
                        {selected.roomMeta.when}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 py-2">
                      <span className="text-[var(--muted)]">{t("colTeacher")}</span>
                      <span className="text-right font-bold text-[var(--text)]">{selected.roomMeta.teacher}</span>
                    </div>
                    <div className="flex justify-between gap-3 py-2">
                      <span className="text-[var(--muted)]">{t("colGroup")}</span>
                      <span className="font-mono font-bold text-[var(--text)]">{selected.roomMeta.group}</span>
                    </div>
                  </div>

                  {selected.roomMeta.note && (
                    <div className="rounded-lg border-l-2 border-[var(--tea)] bg-[var(--secondary)] px-3.5 py-2.5">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                        {t("teacherMessageTag")}
                      </div>
                      <p className="mt-1 font-semibold leading-relaxed text-[var(--text)]">
                        {selected.roomMeta.note}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <div className="bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--hero-muted)]">
                    {selected.kind === "ANN" ? t("announcementSingle") : t("notificationSingle")} · {selected.tag}
                  </div>
                  <h2 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--hero-text)]">
                    {selected.title}
                  </h2>
                </div>

                <div className="space-y-3 p-5 text-xs">
                  <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                    <span className="text-[var(--muted)]">{t("fromAuthorLabel")}</span>
                    <span className="text-right font-bold text-[var(--text)]">{selected.author}</span>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                    <span className="text-[var(--muted)]">{t("dateLabel")}</span>
                    <span className="font-mono font-bold tabular-nums text-[var(--text)]">
                      {formatFullDate(selected.created_at, lang)}
                    </span>
                  </div>
                  <p className="whitespace-pre-line pt-1 leading-relaxed text-[var(--text)]">{selected.body}</p>
                </div>
              </div>
            )
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 text-xs text-[var(--muted)]">
              {t("selectInboxHint")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
