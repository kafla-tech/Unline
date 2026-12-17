import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Send, X } from "lucide-react";
import type { SectionId } from "../config/navigation";
import { AssistantMessage, getAssistantPrompts } from "../hooks/useSmartAssistant";
import { AssistantMessageBubble, AssistantTypingIndicator } from "./AssistantMessageBubble";
import { AssistantPenIcon } from "./AssistantPenIcon";
import { useApp } from "../contexts/AppContext";

interface AssistantDrawerProps {
  open: boolean;
  messages: AssistantMessage[];
  busy: boolean;
  onClose: () => void;
  onSend: (text: string) => void;
  onOpenFullPage: () => void;
  onNavigate: (section: SectionId) => void;
}

export const AssistantDrawer: React.FC<AssistantDrawerProps> = ({
  open,
  messages,
  busy,
  onClose,
  onSend,
  onOpenFullPage,
  onNavigate,
}) => {
  const { user, lang, t } = useApp();
  const isTeacher = user?.role === "TEACHER";
  const prompts = getAssistantPrompts(user?.role, lang);
  const [input, setInput] = useState("");
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Smooth mount -> slide in, and slide out -> unmount lifecycle
  useEffect(() => {
    if (open) {
      setMounted(true);
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setShown(true);
          inputRef.current?.focus();
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    setShown(false);
    const timer = window.setTimeout(() => setMounted(false), 290);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (mounted && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [mounted, shown, messages, busy]);

  if (!mounted) return null;

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const val = input.trim();
    if (!val || busy) return;
    setInput("");
    onSend(val);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end transition-opacity duration-250 ease-out"
      style={{
        backgroundColor: "rgba(17, 13, 20, 0.36)",
        backdropFilter: shown ? "blur(2px)" : "blur(0px)",
        opacity: shown ? 1 : 0,
        pointerEvents: shown ? "auto" : "none",
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Быстрый помощник UniLine"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[400px] flex-col justify-between border-l border-[var(--border)] bg-[var(--card)] p-5 shadow-[0_20px_50px_rgba(0,0,0,0.35)]"
        style={{
          transform: shown ? "translate3d(0, 0, 0)" : "translate3d(100%, 0, 0)",
          transition: shown
            ? "transform 310ms cubic-bezier(0.22, 1, 0.36, 1)"
            : "transform 260ms cubic-bezier(0.4, 0, 0.2, 1)",
          willChange: "transform",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--rose-bg)] text-[var(--text)]">
              <AssistantPenIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display text-xs font-extrabold text-[var(--text)]">{t("aiTitle")}</div>
              <div className="text-[10px] text-[var(--muted)]">
                Gemini AI · {isTeacher ? t("teacherCabinet") : user?.group_name ? `RBAC ${user.group_name}` : user?.role}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть панель помощника"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--nav-hover-pill)] hover:text-[var(--text)] active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="my-4 flex-1 space-y-3.5 overflow-y-auto pr-1">
          {messages.map((msg) => (
            <AssistantMessageBubble
              key={msg.id}
              message={msg}
              onNavigate={(sec) => {
                onClose();
                onNavigate(sec);
              }}
            />
          ))}
          {busy && <AssistantTypingIndicator />}
        </div>

        {/* Quick Chips + Input + Expand to Full Page */}
        <div className="space-y-2.5 border-t border-[var(--border)] pt-3">
          <div className="flex flex-wrap gap-1.5">
            {prompts.slice(0, 3).map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={busy}
                onClick={() => onSend(item.query)}
                className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)] transition hover:border-[var(--border-strong)] disabled:opacity-50"
              >
                {item.label}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isTeacher ? t("aiDrawerPlaceholderTeacher") : t("aiDrawerPlaceholder")}
              className="uni-input flex-1 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="uni-btn-tea flex h-9 w-9 shrink-0 items-center justify-center rounded-xl disabled:opacity-45"
              title={t("sendBtn")}
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>

          <button
            type="button"
            onClick={onOpenFullPage}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1 text-[11px] font-semibold text-[var(--muted)] transition hover:text-[var(--text)]"
          >
            <span>{t("openFullPageBtn")}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
