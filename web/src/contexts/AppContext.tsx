import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { authService, clearTokens, getAccessToken, getRefreshToken, setTokens } from "../services";
import type { AuthUser } from "../types";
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
  toggleTheme: (event?: React.MouseEvent<HTMLElement>) => void;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  notify: (message: string, type?: "success" | "error" | "info") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem("uniline_lang");
    return saved === "kk" || saved === "en" || saved === "ru" ? saved : "ru";
  });
  const [dark, setDark] = useState<boolean>(() => localStorage.getItem("uniline_theme") === "dark");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastTimersRef = useRef<number[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("uniline_theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    return () => {
      toastTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      toastTimersRef.current = [];
    };
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem("uniline_lang", l);
  }, []);

  const t = useCallback((key: string) => translations[lang]?.[key] || translations.ru[key] || key, [lang]);

  const toggleTheme = useCallback(
    (event?: React.MouseEvent<HTMLElement>) => {
      const nextDark = !dark;

      let x = window.innerWidth - 48;
      let y = 36;
      if (event?.currentTarget) {
        const rect = event.currentTarget.getBoundingClientRect();
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      } else if (event && (event.clientX || event.clientY)) {
        x = event.clientX;
        y = event.clientY;
      }

      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const docWithTransition = document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> };
      };

      const spawnRing = () => {
        const ring = document.createElement("span");
        ring.className = "theme-wave-ring";
        ring.style.left = `${x}px`;
        ring.style.top = `${y}px`;
        ring.style.setProperty("--wave-size", `${endRadius * 2}px`);
        document.body.appendChild(ring);
        window.setTimeout(() => ring.remove(), 520);
      };

      if (reduceMotion) {
        setDark(nextDark);
        return;
      }

      if (typeof docWithTransition.startViewTransition === "function") {
        document.documentElement.classList.add("theme-transitioning");
        const transition = docWithTransition.startViewTransition(() => {
          document.documentElement.classList.toggle("dark", nextDark);
          localStorage.setItem("uniline_theme", nextDark ? "dark" : "light");
          flushSync(() => setDark(nextDark));
        });

        transition.ready
          .then(() => {
            spawnRing();
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 480,
                easing: "cubic-bezier(0.4, 0, 0.2, 1)",
                pseudoElement: "::view-transition-new(root)",
              }
            );
          })
          .catch(() => {});

        transition.finished
          .finally(() => {
            document.documentElement.classList.remove("theme-transitioning");
          });
        return;
      }

      // Fallback radial wave for browsers without View Transitions API
      const overlay = document.createElement("div");
      overlay.style.cssText = `
        position: fixed;
        inset: 0;
        z-index: 9998;
        pointer-events: none;
        background: ${nextDark ? "#110D14" : "#FFF5F8"};
        clip-path: circle(0px at ${x}px ${y}px);
      `;
      document.body.appendChild(overlay);
      spawnRing();

      const anim = overlay.animate(
        [
          { clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 0.95 },
          { clipPath: `circle(${endRadius}px at ${x}px ${y}px)`, opacity: 0.95, offset: 0.65 },
          { clipPath: `circle(${endRadius}px at ${x}px ${y}px)`, opacity: 0 },
        ],
        { duration: 480, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }
      );
      window.setTimeout(() => setDark(nextDark), 220);
      anim.onfinish = () => overlay.remove();
    },
    [dark]
  );

  const notify = useCallback((message: string, type: "success" | "error" | "info" = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    const timerId = window.setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
      toastTimersRef.current = toastTimersRef.current.filter((tId) => tId !== timerId);
    }, 4000);
    toastTimersRef.current.push(timerId);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await authService.getMe();
      setUser(me);
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const data = await authService.login({
        identifier,
        password,
        device_name: "UniLine Web Portal",
      });
      setTokens(data.access_token, data.refresh_token);
      setUser(data.user);
      notify("Вход выполнен успешно", "success");
    },
    [notify]
  );

  const logout = useCallback(async () => {
    const refresh = getRefreshToken();
    if (refresh) {
      try {
        await authService.logout(refresh);
      } catch {
        // ignore network errors on logout
      }
    }
    clearTokens();
    setUser(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        loading,
        lang,
        setLang,
        t,
        dark,
        toggleTheme,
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
