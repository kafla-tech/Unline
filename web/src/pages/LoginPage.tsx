import React, { useState } from "react";
import { Lock, Moon, Sun, User as UserIcon } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { UniLineLogo } from "../components/UniLineBrand";

export const LoginPage: React.FC = () => {
  const { login, t, notify, dark, toggleTheme } = useApp();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) return;
    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
    } catch (err: any) {
      notify(err.message || "Ошибка входа", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <button
        onClick={toggleTheme}
        className="uni-card fixed right-5 top-5 flex items-center gap-2 px-3.5 py-2 text-xs font-bold"
      >
        {dark ? <Sun className="h-3.5 w-3.5 text-[var(--yellow)]" /> : <Moon className="h-3.5 w-3.5 text-[var(--blue)]" />}
        {dark ? "Light" : "Dark"}
      </button>

      <div className="uni-card w-full max-w-md p-8">
        <div className="mb-8 flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--mint-border)] bg-[var(--mint-bg)]">
            <UniLineLogo size={26} />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight">{t("appTitle")}</h1>
            <p className="text-[10px] font-bold uppercase tracking-[2px] text-[var(--muted)]">UNIVERSITY, IN ONE LINE</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              {t("usernameOrEmail")}
            </label>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--muted)]" />
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="superadmin / teacher1 / student1"
                className="uni-input w-full py-3 pl-10 pr-4 text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
              {t("password")}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[var(--muted)]" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="uni-input w-full py-3 pl-10 pr-4 text-sm"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full rounded-xl py-3 text-sm font-extrabold text-[var(--on-accent)] shadow-lg transition hover:brightness-105 disabled:opacity-50"
            style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
          >
            {submitting ? "..." : t("signIn")}
          </button>
        </form>

        <div className="uni-secondary mt-6 rounded-xl p-4 text-xs text-[var(--muted)]">
          <div className="mb-1.5 font-bold text-[var(--text)]">Dev Seed Accounts:</div>
          <div className="space-y-1 font-mono text-[11px]">
            <div>Admin: <span className="font-bold text-[var(--mint)]">superadmin</span> / UniLineSuper!2026</div>
            <div>Teacher: <span className="font-bold text-[var(--blue)]">teacher1</span> / Teacher!2026</div>
            <div>Student: <span className="font-bold text-[var(--yellow)]">student1</span> / Student!2026</div>
          </div>
        </div>
      </div>
    </div>
  );
};
