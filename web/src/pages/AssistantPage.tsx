import React, { useEffect, useRef, useState } from "react";
import { RotateCcw, Send } from "lucide-react";
import type { SectionId } from "../config/navigation";
import { AssistantMessage, getAssistantPrompts } from "../hooks/useSmartAssistant";
import { AssistantMessageBubble, AssistantTypingIndicator } from "../components/AssistantMessageBubble";
import { AssistantPenIcon } from "../components/AssistantPenIcon";
import { useApp } from "../contexts/AppContext";

interface AssistantPageProps {
  messages: AssistantMessage[];
  busy: boolean;
  onSend: (text: string) => void;
  onReset: () => void;
  onNavigate: (section: SectionId) => void;
}

export const AssistantPage: React.FC<AssistantPageProps> = ({
  messages,
  busy,
  onSend,
  onReset,
  onNavigate,
}) => {
  const { user, lang, t } = useApp();
  const isTeacher = user?.role === "TEACHER";
  const prompts = getAssistantPrompts(user?.role, lang);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, busy]);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const val = input.trim();
    if (!val || busy) return;
    setInput("");
    onSend(val);
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-124px)] min-h-[500px] max-w-3xl flex-col justify-between pt-1">
      {/* Minimal Focused Header (Variant 2 — Claude / Notion style) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--rose-bg)] text-[var(--text)]">
            <AssistantPenIcon className="h-[18px] w-[18px]" />
          </div>
          <div>
            <div className="font-display text-sm font-extrabold leading-tight text-[var(--text)]">
              {t("aiTitle")}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--muted)]">
              Gemini AI ·{" "}
              {isTeacher
                ? t("teacherCabinet")
                : user?.group_name
                ? `RBAC ${user.group_name}`
                : user?.role}{" "}
              · {t("aiGatewaySub")}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-[var(--muted)] transition hover:bg-[var(--nav-hover-pill)] hover:text-[var(--text)]"
        >
          <RotateCcw className="h-3.5 w-3.5" /> {t("newDialogBtn")}
        </button>
      </div>

      {/* Centered Dialogue Stream */}
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto py-5 pr-1">
        {messages.map((msg) => (
          <AssistantMessageBubble key={msg.id} message={msg} onNavigate={onNavigate} />
        ))}

        {busy && <AssistantTypingIndicator />}
      </div>

      {/* Quick Prompts + Warm Porcelain Input Bar */}
      <div className="space-y-2.5 pt-2">
        <div className="flex flex-wrap gap-1.5">
          {prompts.map((item) => (
            <button
              key={item.label}
              type="button"
              disabled={busy}
              onClick={() => onSend(item.query)}
              className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:opacity-50"
            >
              {item.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={submit}
          className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2 transition focus-within:border-[var(--border-strong)]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isTeacher ? t("aiInputTeacher") : t("aiInputStudent")}
            className="flex-1 bg-transparent px-3 py-1.5 text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="uni-btn-tea inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold disabled:opacity-45"
          >
            <span>{t("sendBtn")}</span>
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
};
