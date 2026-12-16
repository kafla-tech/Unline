import React, { createContext, useContext, useEffect, useState } from "react";
import { apiRequest, AuthUser, clearTokens, getAccessToken, setTokens } from "../services/api";
import { Lang, translations } from "../i18n/translations";

interface Toast {
  id: number;
  message: string;
  type: "success" | "error" | "info";
}

interface AppContextValue {
  user: AuthUser | null;
  loading: boolean;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
  dark: boolean;
  toggleTheme: () => void;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  notify: (message: string, type?: "success" | "error" | "info") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem("uniline_lang") as Lang) || "ru");
  const [dark, setDark] = useState<boolean>(() => localStorage.getItem("uniline_theme") !== "light");
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("uniline_theme", dark ? "dark" : "light");
  }, [dark]);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("uniline_lang", l);
  };

  const t = (key: string) => translations[lang]?.[key] || translations.ru[key] || key;

  const notify = (message: string, type: "success" | "error" | "info" = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4000);
  };

  const refreshUser = async () => {
    if (!getAccessToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest<AuthUser>("/auth/me");
      setUser(me);
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (identifier: string, password: string) => {
    const data = await apiRequest<any>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password, device_name: "UniLine Web Portal" }),
    });
    setTokens(data.access_token, data.refresh_token);
    setUser(data.user);
    notify("Вход выполнен успешно", "success");
  };

  const logout = async () => {
    const refresh = localStorage.getItem("uniline_refresh_token");
    if (refresh) {
      try {
        await apiRequest("/auth/logout", { method: "POST", body: JSON.stringify({ refresh_token: refresh }) });
      } catch {
        // ignore
      }
    }
    clearTokens();
    setUser(null);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        loading,
        lang,
        setLang,
        t,
        dark,
        toggleTheme: () => setDark((d) => !d),
        login,
        logout,
        refreshUser,
        notify,
      }}
    >
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="uni-card px-4 py-3 text-sm font-bold shadow-xl backdrop-blur-md transition-all"
            style={{
              borderColor:
                toast.type === "success"
                  ? "var(--mint-border)"
                  : toast.type === "error"
                  ? "var(--coral)"
                  : "var(--blue)",
              color:
                toast.type === "success"
                  ? "var(--mint)"
                  : toast.type === "error"
                  ? "var(--coral)"
                  : "var(--text)",
            }}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
