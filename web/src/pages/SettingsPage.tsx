import React, { useEffect, useState } from "react";
import { LogOut, Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { authService, getErrorMessage, universityService } from "../services";
import type { Lang } from "../i18n/translations";
import { localizeOrgName, localizeSubject } from "../i18n/academic";
import type { Subject } from "../types";

const LANG_OPTIONS: Array<{ id: Lang; label: string }> = [
  { id: "ru", label: "Русский" },
  { id: "kk", label: "Қазақша" },
  { id: "en", label: "English" },
];

const SOUND_MUTED_STORAGE_KEY = "uniline_notifications_muted";

function getInitials(name?: string | null, fallback?: string): string {
  const raw = (name || fallback || "U").trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return raw.slice(0, 2).toUpperCase();
}

export const SettingsPage: React.FC = () => {
  const { user, lang, setLang, t, dark, toggleTheme, logout, notify } = useApp();
  const [activeTab, setActiveTab] = useState<"general" | "security">("general");
  const [muted, setMuted] = useState<boolean>(() => localStorage.getItem(SOUND_MUTED_STORAGE_KEY) === "true");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [teacherSubjects, setTeacherSubjects] = useState<Subject[]>([]);

  useEffect(() => {
    if (user?.role !== "TEACHER") {
      setTeacherSubjects([]);
      return;
    }
    let active = true;
    universityService
      .getSubjects()
      .then((list) => active && setTeacherSubjects(list))
      .catch(() => active && setTeacherSubjects([]));
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    const onSoundSync = (e: Event) => {
      const custom = e as CustomEvent<{ muted: boolean }>;
      if (typeof custom.detail?.muted === "boolean") {
        setMuted(custom.detail.muted);
      }
    };
    window.addEventListener("uniline:sound-change", onSoundSync);
    return () => window.removeEventListener("uniline:sound-change", onSoundSync);
  }, []);

  const handleSetMuted = (nextMuted: boolean) => {
    setMuted(nextMuted);
    localStorage.setItem(SOUND_MUTED_STORAGE_KEY, String(nextMuted));
    window.dispatchEvent(new CustomEvent("uniline:sound-change", { detail: { muted: nextMuted } }));
    notify(nextMuted ? t("soundOffBadge") : t("soundOnBadge"), "info");
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      notify(t("updatePassword"), "success");
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Error"), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const fullName = user?.profile?.full_name || user?.username || "User";
  const initials = getInitials(user?.profile?.full_name, user?.username);
  const isTeacher = user?.role === "TEACHER";
  const orgDisplay = user?.department_name
    ? localizeOrgName(user.department_name, lang)
    : user?.faculty_name
    ? localizeOrgName(user.faculty_name, lang)
    : null;
  const subtitleParts = [
    isTeacher ? t("teacherCabinet") : t("personalCabinet"),
    user?.group_name ? `${t("groupLabel")} ${user.group_name}` : null,
    user?.course_year ? `${user.course_year} ${t("courseWord")}` : null,
    orgDisplay,
  ].filter(Boolean);

  return (
    <div className="space-y-6 pt-1">
      {/* Warm Notebook Masthead with Monogram + Underline Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--rose-bg)] font-display text-xl font-extrabold tracking-tight text-[var(--text)]">
            {initials}
          </div>
          <div className="pb-0.5">
            <div className="font-display text-lg font-extrabold leading-tight text-[var(--text)]">
              {fullName}
            </div>
            {isTeacher && teacherSubjects.length > 0 ? (
              <>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {teacherSubjects.map((subj, idx) => (
                    <span
                      key={subj.id}
                      className={
                        idx === 0
                          ? "rounded-lg bg-[var(--rose-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--text)]"
                          : "rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text)]"
                      }
                    >
                      {localizeSubject(subj.name, lang, subj.code)}
                    </span>
                  ))}
                </div>
                {orgDisplay && <div className="mt-1 text-xs text-[var(--muted)]">{orgDisplay}</div>}
              </>
            ) : (
              <div className="mt-0.5 text-xs text-[var(--muted)]">{subtitleParts.join(" · ")}</div>
            )}
          </div>
        </div>

        {/* Underline Section Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]">
          {(
            [
              { id: "general", label: t("tabSettings") },
              { id: "security", label: t("tabSecurity") },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`border-b-2 px-3.5 py-2 text-xs transition ${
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

      {/* Main 8+4 Split */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left 8 Cols */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 lg:col-span-8">
          {activeTab === "general" ? (
            <div className="divide-y divide-dashed divide-[var(--border-strong)]">
              {/* Language */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5">
                <div>
                  <div className="text-sm font-bold text-[var(--text)]">{t("interfaceLang")}</div>
                  <div className="mt-0.5 text-xs text-[var(--muted)]">{t("interfaceLangDesc")}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {LANG_OPTIONS.map((opt) => {
                    const active = lang === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLang(opt.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs transition ${
                          active
                            ? "border-[var(--border-strong)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                            : "border-[var(--border)] bg-[var(--secondary)] font-medium text-[var(--muted)] hover:text-[var(--text)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Theme with Radial Wave */}
              <div className="flex flex-wrap items-center justify-between gap-3 py-5">
                <div>
                  <div className="text-sm font-bold text-[var(--text)]">{t("appearance")}</div>
                  <div className="mt-0.5 text-xs text-[var(--muted)]">{t("appearanceDesc")}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      if (dark) toggleTheme(e);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition ${
                      !dark
                        ? "border-[var(--border-strong)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                        : "border-[var(--border)] bg-[var(--secondary)] font-medium text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5" /> {t("themeLight")}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      if (!dark) toggleTheme(e);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition ${
                      dark
                        ? "border-[var(--border-strong)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                        : "border-[var(--border)] bg-[var(--secondary)] font-medium text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5" /> {t("themeDark")}
                  </button>
                </div>
              </div>

              {/* Notification Sound */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-5">
                <div>
                  <div className="text-sm font-bold text-[var(--text)]">{t("notifSound")}</div>
                  <div className="mt-0.5 text-xs text-[var(--muted)]">{t("notifSoundDesc")}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSetMuted(false)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition ${
                      !muted
                        ? "border-[var(--border-strong)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                        : "border-[var(--border)] bg-[var(--secondary)] font-medium text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5" /> {t("soundOnBadge")}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetMuted(true)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs transition ${
                      muted
                        ? "border-[var(--border-strong)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                        : "border-[var(--border)] bg-[var(--secondary)] font-medium text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    <VolumeX className="h-3.5 w-3.5" /> {t("soundOffBadge")}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Password Change */}
              <form onSubmit={changePassword} className="space-y-3.5">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                  {t("changePassword")}
                </div>
                <p className="text-xs text-[var(--muted)]">{t("changePasswordDesc")}</p>
                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                  <input
                    type="password"
                    required
                    placeholder={t("currentPassword")}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="uni-input px-3 py-2 text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder={t("newPasswordMin")}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="uni-input px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="uni-btn-tea rounded-xl px-4 py-2 text-xs font-extrabold disabled:opacity-50"
                  >
                    {submitting ? t("saving") : t("updatePassword")}
                  </button>
                </div>
              </form>

              {/* Info Security Architecture */}
              <div className="border-t border-[var(--border)] pt-5">
                <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                  {t("securityArch")}
                </div>
                <div className="divide-y divide-dashed divide-[var(--border-strong)] text-xs">
                  <div className="flex justify-between gap-3 py-2">
                    <span className="text-[var(--muted)]">{t("dbIsolation")}</span>
                    <span className="font-mono font-bold text-[var(--text)]">uniline_auth + academic</span>
                  </div>
                  <div className="flex justify-between gap-3 py-2">
                    <span className="text-[var(--muted)]">{t("passwordHash")}</span>
                    <span className="font-mono font-bold text-[var(--text)]">Argon2id</span>
                  </div>
                  <div className="flex justify-between gap-3 py-2">
                    <span className="text-[var(--muted)]">{t("sessionsLabel")}</span>
                    <span className="font-mono font-bold text-[var(--text)]">JWT + Refresh</span>
                  </div>
                  <div className="flex justify-between gap-3 py-2">
                    <span className="text-[var(--muted)]">{t("accessRights")}</span>
                    <span className="font-mono font-bold text-[var(--text)]">
                      {isTeacher ? t("accessTeacher") : t("accessStudent")}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 py-2">
                    <span className="text-[var(--muted)]">{t("studyDataLabel")}</span>
                    <span className="font-bold text-[var(--text)]">{t("studyDataVal")}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right 4 Cols: Account Card + Safe Logout */}
        <div className="lg:sticky lg:top-5 lg:col-span-4">
          <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
            <div className="bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--hero-muted)]">
                {t("accountTag")} · {user ? t(`role${user.role}`) : "USER"}
              </div>
              <h2 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--hero-text)]">
                {fullName}
              </h2>
              {isTeacher && teacherSubjects.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {teacherSubjects.map((subj, idx) => (
                    <span
                      key={subj.id}
                      className="rounded-md px-2 py-0.5 text-[11px] font-bold"
                      style={
                        idx === 0
                          ? { backgroundColor: "rgba(197, 203, 131, 0.18)", color: "var(--tea)" }
                          : { backgroundColor: "var(--hero-badge-bg)", color: "var(--hero-text)" }
                      }
                    >
                      {localizeSubject(subj.name, lang, subj.code)}
                    </span>
                  ))}
                </div>
              )}
              <div className="mt-2 truncate font-mono text-xs text-[var(--hero-muted)]">
                @{user?.username}
                {user?.email ? ` · ${user.email}` : ""}
              </div>
            </div>

            <div className="space-y-4 p-5 text-xs">
              <div className="divide-y divide-dashed divide-[var(--border-strong)]">
                {user?.group_name && (
                  <div className="flex justify-between gap-3 py-2 first:pt-0">
                    <span className="text-[var(--muted)]">{t("groupLabel")}</span>
                    <span className="font-bold text-[var(--text)]">{user.group_name}</span>
                  </div>
                )}
                {user?.course_year && (
                  <div className="flex justify-between gap-3 py-2 first:pt-0">
                    <span className="text-[var(--muted)]">{t("courseLabel")}</span>
                    <span className="font-bold text-[var(--text)]">
                      {user.course_year} {t("courseWord")} · {t("semesterFall")}
                    </span>
                  </div>
                )}
                {orgDisplay && (
                  <div className="flex justify-between gap-3 py-2 first:pt-0">
                    <span className="text-[var(--muted)]">{isTeacher ? t("departmentLabel") : t("unitLabel")}</span>
                    <span className="text-right font-bold text-[var(--text)]">
                      {orgDisplay}
                    </span>
                  </div>
                )}
                <div className="flex justify-between gap-3 py-2 first:pt-0">
                  <span className="text-[var(--muted)]">{t("protectionLabel")}</span>
                  <span className="font-mono font-bold text-[var(--mint)]">2 DB · RBAC</span>
                </div>
              </div>

              {/* Logout with Safe Inline Confirmation */}
              <div className="border-t border-[var(--border)] pt-3">
                {confirmLogout ? (
                  <div className="space-y-2.5 rounded-xl border border-[var(--coral)] bg-[var(--coral-bg)] p-3">
                    <div className="text-xs font-bold text-[var(--coral)]">
                      {t("logoutConfirm")} @{user?.username}?
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void logout()}
                        className="flex-1 rounded-lg bg-[var(--coral)] px-3 py-1.5 text-xs font-extrabold text-[#FFFCF6] transition hover:opacity-90"
                      >
                        {t("yesLogout")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmLogout(false)}
                        className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--text)] transition hover:opacity-90"
                      >
                        {t("cancel")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmLogout(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--coral)]/45 bg-[var(--coral-bg)] px-3.5 py-2.5 text-xs font-bold text-[var(--coral)] transition hover:border-[var(--coral)]"
                  >
                    <LogOut className="h-3.5 w-3.5" /> {t("logoutAccount")}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
