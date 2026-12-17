import React, { useCallback, useEffect, useMemo, useState } from "react";
import { KeyRound, Plus, ShieldCheck, ShieldOff, X } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { SelectField } from "../components/SelectField";
import { localizeOrgName } from "../i18n/academic";
import { getErrorMessage, universityService } from "../services";
import type {
  CreateUserPayload,
  Department,
  Faculty,
  Group,
  Specialty,
  UserListItem,
  UserRole,
} from "../types";

type RoleTab = "ALL" | "STUDENT" | "TEACHER" | "ADMIN";

function getInitials(name?: string | null, fallback?: string): string {
  const raw = (name || fallback || "U").trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return raw.slice(0, 2).toUpperCase();
}

export const UsersPage: React.FC<{ roleFilter?: "STUDENT" | "TEACHER" }> = ({ roleFilter }) => {
  const { notify, t, lang } = useApp();
  const [allUsers, setAllUsers] = useState<UserListItem[]>([]);
  const [roleTab, setRoleTab] = useState<RoleTab>(roleFilter || "ALL");
  const [groupFilter, setGroupFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);

  const [showResetBox, setShowResetBox] = useState(false);
  const [resetPwd, setResetPwd] = useState("UniLine!2026");
  const [resetting, setResetting] = useState(false);

  const [form, setForm] = useState<CreateUserPayload>({
    username: "",
    email: "",
    password: "TempPassword!2026",
    role: roleFilter || "STUDENT",
    first_name: "",
    last_name: "",
    faculty_id: "",
    specialty_id: "",
    group_id: "",
    department_id: "",
  });

  useEffect(() => {
    if (roleFilter) setRoleTab(roleFilter);
  }, [roleFilter]);

  // Load reference catalogs once
  useEffect(() => {
    let active = true;
    universityService
      .getFaculties()
      .then((d) => {
        if (!active) return;
        setFaculties(d);
        if (d[0]) setForm((f) => ({ ...f, faculty_id: f.faculty_id || d[0].id }));
      })
      .catch(() => {});
    universityService
      .getSpecialties()
      .then((d) => {
        if (!active) return;
        setSpecialties(d);
        if (d[0]) setForm((f) => ({ ...f, specialty_id: f.specialty_id || d[0].id }));
      })
      .catch(() => {});
    universityService
      .getDepartments()
      .then((d) => {
        if (!active) return;
        setDepartments(d);
        if (d[0]) setForm((f) => ({ ...f, department_id: f.department_id || d[0].id }));
      })
      .catch(() => {});
    universityService
      .getGroups()
      .then((d) => {
        if (!active) return;
        setGroups(d);
        if (d[0]) setForm((f) => ({ ...f, group_id: f.group_id || d[0].id }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(async () => {
    const data = await universityService.getUsers({ page_size: 200 });
    setAllUsers(data.items || []);
  }, []);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const counts = useMemo(
    () => ({
      all: allUsers.length,
      students: allUsers.filter((u) => u.role === "STUDENT").length,
      teachers: allUsers.filter((u) => u.role === "TEACHER").length,
      admins: allUsers.filter((u) => u.role === "ADMIN").length,
    }),
    [allUsers],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (roleTab !== "ALL" && u.role !== roleTab) return false;
      if (roleTab === "STUDENT" && groupFilter && u.group_name !== groupFilter) return false;
      if (q) {
        const hay = [
          u.full_name,
          u.username,
          u.email,
          u.role,
          u.group_name || "",
          u.department_name || "",
          u.department_name ? localizeOrgName(u.department_name, lang) : "",
          u.student_card_number || "",
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [allUsers, roleTab, groupFilter, search, lang]);

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!filtered.some((u) => u.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  const selected = useMemo(
    () => filtered.find((u) => u.id === selectedId) || filtered[0] || null,
    [filtered, selectedId],
  );

  useEffect(() => {
    setShowResetBox(false);
  }, [selected?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const created = await universityService.createUser({
        ...form,
        faculty_id: form.role === "STUDENT" ? form.faculty_id : undefined,
        specialty_id: form.role === "STUDENT" ? form.specialty_id : undefined,
        group_id: form.role === "STUDENT" ? form.group_id : undefined,
        department_id: form.role === "TEACHER" ? form.department_id : undefined,
      });
      notify(`${created.full_name} (@${created.username})`, "success");
      setForm((prev) => ({ ...prev, username: "", email: "", first_name: "", last_name: "" }));
      setShowCreate(false);
      await load();
      setSelectedId(created.id);
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Error"), "error");
    } finally {
      setCreating(false);
    }
  };

  const toggleBlock = async (u: UserListItem) => {
    try {
      await universityService.setUserActive(u.id, !u.is_active);
      notify(u.is_active ? `${u.full_name} · ${t("statusBlocked")}` : `${u.full_name} · ${t("statusActive")}`, "info");
      await load();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Error"), "error");
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !resetPwd.trim() || resetting) return;
    setResetting(true);
    try {
      await universityService.resetUserPassword(selected.id, resetPwd.trim());
      notify(`${selected.username} · ${t("resetPasswordBtn")} ✓`, "success");
      setShowResetBox(false);
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Error"), "error");
    } finally {
      setResetting(false);
    }
  };

  const roleTabs: Array<{ id: RoleTab; label: string }> = [
    { id: "ALL", label: `${t("all")} (${counts.all})` },
    { id: "STUDENT", label: `${t("students")} (${counts.students})` },
    { id: "TEACHER", label: `${t("teachers")} (${counts.teachers})` },
    { id: "ADMIN", label: `${t("adminsTab")} (${counts.admins})` },
  ];

  const isFiltered = search.trim().length > 0 || roleTab !== "ALL" || Boolean(groupFilter);

  return (
    <div className="space-y-5 pt-1">
      {/* Warm Notebook Masthead + Role Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
            {counts.all}
          </div>
          <div className="pb-0.5">
            <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">
              {t("systemUsersTitle")}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums text-[var(--muted)]">
              <span>{t("students")}: {counts.students}</span>
              <span>·</span>
              <span>{t("teachers")}: {counts.teachers}</span>
              <span>·</span>
              <span>{t("adminsTab")}: {counts.admins}</span>
              <span>·</span>
              <button
                type="button"
                onClick={() => {
                  setForm((f) => ({
                    ...f,
                    role: roleTab === "TEACHER" || roleTab === "ADMIN" ? roleTab : "STUDENT",
                  }));
                  setShowCreate((s) => !s);
                }}
                className="inline-flex items-center gap-1 font-bold text-[var(--text)] underline transition hover:opacity-80"
              >
                <Plus className="h-3 w-3" /> {t("newUserBtn")}
              </button>
            </div>
          </div>
        </div>

        {/* Wrapped Dusty Rose Role Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]">
          {roleTabs.map((tab) => {
            const active = roleTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setRoleTab(tab.id);
                  if (tab.id !== "STUDENT") setGroupFilter("");
                }}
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

      {/* Inline Collapsible Create User Form */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="space-y-4 rounded-xl border border-[var(--border-strong)] bg-[var(--card)] p-5"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {t("newUserBtn")}
            </span>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg p-1 text-[var(--muted)] transition hover:text-[var(--text)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              required
              placeholder={t("firstNamePlaceholder")}
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              className="uni-input px-3 py-2 text-xs"
            />
            <input
              required
              placeholder={t("lastNamePlaceholder")}
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              className="uni-input px-3 py-2 text-xs"
            />
            <SelectField
              value={form.role}
              onChange={(val) => setForm({ ...form, role: val as UserRole })}
              staticWhenSingle={false}
              options={[
                { value: "STUDENT", label: t("roleSTUDENT") },
                { value: "TEACHER", label: t("roleTEACHER") },
                { value: "ADMIN", label: t("roleADMIN") },
              ]}
            />
            <input
              required
              placeholder={t("loginPlaceholder")}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="uni-input px-3 py-2 text-xs"
            />
            <input
              required
              type="email"
              placeholder="Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="uni-input px-3 py-2 text-xs"
            />
            <input
              required
              placeholder={t("tempPasswordPlaceholder")}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="uni-input px-3 py-2 font-mono text-xs"
            />

            {form.role === "STUDENT" && (
              <>
                <SelectField
                  value={form.faculty_id || ""}
                  onChange={(val) => setForm({ ...form, faculty_id: val })}
                  options={faculties.map((f) => ({ value: f.id, label: localizeOrgName(f.name, lang) }))}
                />
                <SelectField
                  value={form.specialty_id || ""}
                  onChange={(val) => setForm({ ...form, specialty_id: val })}
                  options={specialties.map((s) => ({ value: s.id, label: localizeOrgName(s.name, lang) }))}
                />
                <SelectField
                  value={form.group_id || ""}
                  onChange={(val) => setForm({ ...form, group_id: val })}
                  options={groups.map((g) => ({ value: g.id, label: g.name }))}
                />
              </>
            )}

            {form.role === "TEACHER" && (
              <div className="sm:col-span-2">
                <SelectField
                  value={form.department_id || ""}
                  onChange={(val) => setForm({ ...form, department_id: val })}
                  options={departments.map((d) => ({ value: d.id, label: localizeOrgName(d.name, lang) }))}
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-xs font-bold text-[var(--muted)] transition hover:text-[var(--text)]"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={creating}
              className="uni-btn-tea rounded-lg px-4 py-2 text-xs font-extrabold disabled:opacity-50"
            >
              {creating ? t("saving") : t("createUserBtn")}
            </button>
          </div>
        </form>
      )}

      {/* Quiet Underlined Search + Student Group Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="flex min-w-[220px] flex-1 items-center gap-2">
          <span className="text-xs font-semibold text-[var(--muted)]">{t("searchLabel")}</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchUsersPlaceholder")}
            className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
          />
          {search.trim() && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="text-xs font-semibold text-[var(--muted)] transition hover:text-[var(--text)]"
            >
              {t("reset")}
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs">
          {roleTab === "STUDENT" && groups.length > 0 && (
            <SelectField
              compact
              align="right"
              value={groupFilter}
              onChange={setGroupFilter}
              staticWhenSingle={false}
              className="min-w-[140px]"
              options={[
                { value: "", label: t("allGroups") },
                ...groups.map((g) => ({ value: g.name, label: g.name, meta: `${g.students_count}` })),
              ]}
            />
          )}
          <span className="tabular-nums text-[var(--muted)]">
            {t("shownOf")}: <b className="text-[var(--text)]">{filtered.length}</b> {t("ofWord")} {allUsers.length}
          </span>
        </div>
      </div>

      {/* Main 8+4 Split: People Directory Sheet (Left) + Sticky Person Dossier (Right) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 lg:col-span-8">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {roleTab === "ALL"
                ? t("users")
                : roleTab === "STUDENT"
                ? t("students")
                : roleTab === "TEACHER"
                ? t("teachers")
                : t("adminsTab")}
            </span>
            <span className="text-xs tabular-nums text-[var(--muted)]">
              {filtered.length} {t("entriesWord")}
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <div className="font-display text-base font-extrabold text-[var(--text)]">{t("noRecordsFound")}</div>
              <p className="mt-1 text-xs text-[var(--muted)]">{t("noMatchesSub")}</p>
              {isFiltered && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setRoleTab("ALL");
                    setGroupFilter("");
                  }}
                  className="mt-4 border-b border-[var(--text)] pb-0.5 text-xs font-bold text-[var(--text)]"
                >
                  {t("resetFilters")}
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-dashed divide-[var(--border-strong)]">
              {filtered.map((u) => {
                const isSel = selected?.id === u.id;
                const initials = getInitials(u.full_name, u.username);
                const metaLine = [
                  u.group_name ? `${t("groupLabel")} ${u.group_name}` : null,
                  u.student_card_number || null,
                  u.department_name ? localizeOrgName(u.department_name, lang) : null,
                  !u.group_name && !u.department_name ? u.email : null,
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedId(u.id)}
                    className={`group flex w-full items-center justify-between gap-3 py-3 text-left transition first:pt-0 last:pb-0 ${
                      !u.is_active ? "opacity-55" : ""
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-extrabold transition ${
                          isSel
                            ? "bg-[var(--rose-bg)] text-[var(--text)]"
                            : "bg-[var(--secondary)] text-[var(--muted)] group-hover:text-[var(--text)]"
                        }`}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span
                            className={`truncate text-sm font-bold text-[var(--text)] ${
                              isSel ? "-mx-1.5 rounded bg-[var(--rose-bg)] px-1.5 py-0.5 font-extrabold" : ""
                            }`}
                          >
                            {u.full_name}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--muted)]">@{u.username}</span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-[var(--muted)]">{metaLine}</div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                          u.role === "ADMIN"
                            ? "bg-[var(--mint-bg)] text-[var(--mint)]"
                            : u.role === "TEACHER"
                            ? "bg-[var(--rose-bg)] text-[var(--text)]"
                            : "bg-[var(--secondary)] text-[var(--muted)]"
                        }`}
                      >
                        {t(`role${u.role}`)}
                      </span>
                      <span
                        className="h-2 w-2 rounded-full"
                        title={u.is_active ? t("statusActive") : t("statusBlocked")}
                        style={{ backgroundColor: u.is_active ? "var(--mint)" : "var(--coral)" }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 4 Cols: Sticky Person Dossier */}
        <div className="lg:sticky lg:top-5 lg:col-span-4">
          {selected ? (
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <div className="bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--hero-muted)]">
                  {t("dossierTag")} · {t(`role${selected.role}`)}
                </div>
                <h2 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--hero-text)]">
                  {selected.full_name}
                </h2>
                <div className="mt-0.5 truncate font-mono text-xs text-[var(--hero-muted)]">
                  @{selected.username} · {selected.email}
                </div>
              </div>

              <div className="space-y-4 p-5 text-xs">
                <div className="divide-y divide-dashed divide-[var(--border-strong)]">
                  <div className="flex justify-between gap-3 py-2 first:pt-0">
                    <span className="text-[var(--muted)]">{t("roleLabel")}</span>
                    <span className="font-mono font-bold text-[var(--text)]">
                      {selected.is_super_admin ? "SuperAdmin" : t(`role${selected.role}`)}
                    </span>
                  </div>
                  {selected.group_name && (
                    <div className="flex justify-between gap-3 py-2">
                      <span className="text-[var(--muted)]">{t("groupLabel")}</span>
                      <span className="font-mono font-bold text-[var(--text)]">{selected.group_name}</span>
                    </div>
                  )}
                  {selected.student_card_number && (
                    <div className="flex justify-between gap-3 py-2">
                      <span className="text-[var(--muted)]">{t("studentCardLabel")}</span>
                      <span className="font-mono font-bold text-[var(--text)]">{selected.student_card_number}</span>
                    </div>
                  )}
                  {selected.department_name && (
                    <div className="flex justify-between gap-3 py-2">
                      <span className="text-[var(--muted)]">{t("departmentLabel")}</span>
                      <span className="text-right font-bold text-[var(--text)]">
                        {localizeOrgName(selected.department_name, lang)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-3 py-2">
                    <span className="text-[var(--muted)]">{t("statusLabel")}</span>
                    <span
                      className="font-extrabold"
                      style={{ color: selected.is_active ? "var(--mint)" : "var(--coral)" }}
                    >
                      {selected.is_active ? t("statusActive") : t("statusBlocked")}
                    </span>
                  </div>
                </div>

                {showResetBox && (
                  <form
                    onSubmit={handleResetPassword}
                    className="space-y-2 rounded-xl border border-[var(--border-strong)] bg-[var(--secondary)] p-3"
                  >
                    <input
                      required
                      minLength={8}
                      value={resetPwd}
                      onChange={(e) => setResetPwd(e.target.value)}
                      placeholder={t("newPasswordMin")}
                      className="uni-input w-full px-2.5 py-1.5 font-mono text-xs"
                    />
                    <div className="flex gap-1.5">
                      <button
                        type="submit"
                        disabled={resetting}
                        className="uni-btn-tea flex-1 rounded-lg py-1.5 text-[11px] font-extrabold disabled:opacity-50"
                      >
                        {resetting ? t("saving") : t("save")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowResetBox(false)}
                        className="rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--muted)]"
                      >
                        {t("cancel")}
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-2 gap-2 border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    onClick={() => setShowResetBox((v) => !v)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2 text-[11px] font-bold text-[var(--text)] transition hover:border-[var(--border-strong)]"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[var(--muted)]" />
                    {t("resetPasswordBtn")}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleBlock(selected)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-bold transition ${
                      selected.is_active
                        ? "border-[var(--coral)]/45 bg-[var(--coral-bg)] text-[var(--coral)] hover:border-[var(--coral)]"
                        : "border-[var(--mint-border)] bg-[var(--mint-bg)] text-[var(--mint)]"
                    }`}
                  >
                    {selected.is_active ? (
                      <>
                        <ShieldOff className="h-3.5 w-3.5" /> {t("blockUserBtn")}
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-3.5 w-3.5" /> {t("unblockUserBtn")}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 text-xs text-[var(--muted)]">
              {t("selectUserHint")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
