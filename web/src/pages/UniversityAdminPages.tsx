import React, { useEffect, useState } from "react";
import { Plus, Search, ShieldOff } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { apiRequest } from "../services/api";

export const UsersPage: React.FC<{ roleFilter?: "STUDENT" | "TEACHER" }> = ({ roleFilter }) => {
  const { notify } = useApp();
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [faculties, setFaculties] = useState<any[]>([]);
  const [specialties, setSpecialties] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);

  const [form, setForm] = useState({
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

  const load = async () => {
    const qs = new URLSearchParams();
    if (roleFilter) qs.set("role", roleFilter);
    if (search.trim()) qs.set("search", search.trim());
    const data = await apiRequest(`/users?${qs.toString()}`);
    setItems(data.items || []);
  };

  useEffect(() => {
    load().catch(() => {});
    apiRequest("/faculties").then((d) => {
      setFaculties(d);
      if (d[0]) setForm((f) => ({ ...f, faculty_id: f.faculty_id || d[0].id }));
    }).catch(() => {});
    apiRequest("/specialties").then((d) => {
      setSpecialties(d);
      if (d[0]) setForm((f) => ({ ...f, specialty_id: f.specialty_id || d[0].id }));
    }).catch(() => {});
    apiRequest("/departments").then((d) => {
      setDepartments(d);
      if (d[0]) setForm((f) => ({ ...f, department_id: f.department_id || d[0].id }));
    }).catch(() => {});
    apiRequest("/groups").then((d) => {
      setGroups(d);
      if (d[0]) setForm((f) => ({ ...f, group_id: f.group_id || d[0].id }));
    }).catch(() => {});
  }, [roleFilter, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/users", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          faculty_id: form.role === "STUDENT" ? form.faculty_id : undefined,
          specialty_id: form.role === "STUDENT" ? form.specialty_id : undefined,
          group_id: form.role === "STUDENT" ? form.group_id : undefined,
          department_id: form.role === "TEACHER" ? form.department_id : undefined,
        }),
      });
      notify("Пользователь создан", "success");
      setShowCreate(false);
      load();
    } catch (err: any) {
      notify(err.message, "error");
    }
  };

  const toggleBlock = async (u: any) => {
    try {
      await apiRequest(`/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      notify(u.is_active ? "Пользователь заблокирован" : "Пользователь активирован", "info");
      load();
    } catch (err: any) {
      notify(err.message, "error");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по логину или email..."
            className="uni-input py-2 pl-9 pr-4 text-xs"
          />
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-[var(--on-accent)]"
          style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
        >
          <Plus className="h-4 w-4" /> Добавить пользователя
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="uni-card grid grid-cols-1 gap-3 border-[var(--mint-border)] p-5 sm:grid-cols-3">
          <input required placeholder="Логин" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="uni-input p-2.5 text-xs" />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="uni-input p-2.5 text-xs" />
          <input required placeholder="Временный пароль" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="uni-input p-2.5 text-xs" />
          <input required placeholder="Имя" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className="uni-input p-2.5 text-xs" />
          <input required placeholder="Фамилия" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className="uni-input p-2.5 text-xs" />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as any })} className="uni-input p-2.5 text-xs">
            <option value="STUDENT">STUDENT</option>
            <option value="TEACHER">TEACHER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
          {form.role === "STUDENT" && (
            <>
              <select value={form.faculty_id} onChange={(e) => setForm({ ...form, faculty_id: e.target.value })} className="uni-input p-2.5 text-xs">
                {faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
              <select value={form.specialty_id} onChange={(e) => setForm({ ...form, specialty_id: e.target.value })} className="uni-input p-2.5 text-xs">
                {specialties.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select value={form.group_id} onChange={(e) => setForm({ ...form, group_id: e.target.value })} className="uni-input p-2.5 text-xs">
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </>
          )}
          {form.role === "TEACHER" && (
            <select value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })} className="uni-input p-2.5 text-xs">
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          )}
          <button
            type="submit"
            className="rounded-xl py-2.5 text-xs font-extrabold text-[var(--on-accent)]"
            style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
          >
            Создать
          </button>
        </form>
      )}

      <div className="uni-card overflow-x-auto">
        <table className="uni-table">
          <thead>
            <tr>
              <th>ФИО</th>
              <th>Логин</th>
              <th>Email</th>
              <th>Роль</th>
              <th>Группа / Кафедра</th>
              <th>Статус</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {items.map((u) => (
              <tr key={u.id}>
                <td className="font-bold">{u.full_name}</td>
                <td className="font-mono text-[var(--muted)]">{u.username}</td>
                <td className="text-[var(--muted)]">{u.email}</td>
                <td>
                  <span className="rounded-md bg-[var(--blue-bg)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--blue)]">
                    {u.role}
                  </span>
                </td>
                <td className="text-[var(--muted)]">{u.group_name || u.department_name || "—"}</td>
                <td>
                  <span className="text-[11px] font-extrabold" style={{ color: u.is_active ? "var(--mint)" : "var(--coral)" }}>
                    {u.is_active ? "Active" : "Blocked"}
                  </span>
                </td>
                <td>
                  <button
                    onClick={() => toggleBlock(u)}
                    className="uni-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[var(--muted)] hover:border-[var(--coral)] hover:text-[var(--coral)]"
                  >
                    <ShieldOff className="h-3 w-3" /> {u.is_active ? "Блок" : "Разблок"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const CatalogPage: React.FC<{
  endpoint: string;
  title: string;
  columns: { key: string; label: string }[];
}> = ({ endpoint, title, columns }) => {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => {
    apiRequest(endpoint).then((d) => setRows(Array.isArray(d) ? d : d.items || [])).catch(() => {});
  }, [endpoint]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-extrabold">{title}</h2>
        <span className="uni-secondary rounded-lg px-3 py-1 text-xs font-bold text-[var(--muted)]">Всего: {rows.length}</span>
      </div>
      <div className="uni-card overflow-x-auto">
        <table className="uni-table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id || i}>
                {columns.map((c) => (
                  <td key={c.key} className="font-medium">
                    {c.key === "color_hex" ? (
                      <span className="inline-flex items-center gap-2 font-mono">
                        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: r[c.key] }} />
                        {r[c.key]}
                      </span>
                    ) : (
                      String(r[c.key] ?? "—")
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
