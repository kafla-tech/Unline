import React, { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import type { SectionId } from "../config/navigation";
import { useApp } from "../contexts/AppContext";
import type { AssistantMessage } from "../hooks/useSmartAssistant";
import { AssistantPenIcon } from "./AssistantPenIcon";

interface AssistantMessageBubbleProps {
  message: AssistantMessage;
  onNavigate?: (section: SectionId) => void;
}

const animatedMessageIds = new Set<string>(["welcome"]);

function parseLineRow(line: string): { left: string; right: string; isTime?: boolean } | null {
  const clean = line.replace(/^[•\-○]\s*/, "").trim();

  // 1. Time or time-range row: "09:00 — Алгоритмы" or "09:00–10:30: Алгоритмы"
  const timeMatch = clean.match(/^(\d{1,2}:\d{2}(?:\s*[–—-]\s*\d{1,2}:\d{2})?)\s*(?:[–—\-·:]\s*|\s+)(.+)$/);
  if (timeMatch) {
    return { left: timeMatch[1].trim(), right: timeMatch[2].trim(), isTime: true };
  }

  // 2. Key: Value row (ONLY split on ": " so times like 09:00 and URLs like https:// never break!)
  const idx = clean.indexOf(": ");
  if (idx > 1 && idx < 28 && !clean.slice(0, idx).includes("://")) {
    return { left: clean.slice(0, idx).trim(), right: clean.slice(idx + 2).trim() };
  }
  return null;
}

export const AssistantMessageBubble: React.FC<AssistantMessageBubbleProps> = ({
  message,
  onNavigate,
}) => {
  const { t } = useApp();
  const streamTarget = message.card && message.advice ? message.advice.text : message.text;
  const shouldStream =
    message.role === "assistant" &&
    streamTarget.length > 0 &&
    !animatedMessageIds.has(message.id) &&
    !(typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  const [visibleChars, setVisibleChars] = useState<number>(() =>
    shouldStream ? 0 : streamTarget.length,
  );
  const [streamDone, setStreamDone] = useState<boolean>(() => !shouldStream);

  useEffect(() => {
    if (!shouldStream) {
      animatedMessageIds.add(message.id);
      setVisibleChars(streamTarget.length);
      setStreamDone(true);
      return;
    }

    const total = streamTarget.length;
    const step = Math.max(2, Math.ceil(total / 26));
    let current = 0;

    const timer = window.setInterval(() => {
      current = Math.min(total, current + step);
      setVisibleChars(current);
      if (current >= total) {
        window.clearInterval(timer);
        animatedMessageIds.add(message.id);
        setStreamDone(true);
      }
    }, 16);

    return () => {
      window.clearInterval(timer);
      animatedMessageIds.add(message.id);
    };
  }, [message.id, streamTarget, shouldStream]);

  if (message.role === "user") {
    return (
      <div className="uni-msg-in flex justify-end">
        <div className="max-w-[84%] rounded-2xl rounded-br-md bg-[var(--rose-bg)] px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-[var(--text)]">
          {message.text}
        </div>
      </div>
    );
  }

  const card = message.card;
  const advice = message.advice;
  const isSecurity = card?.tone === "security";
  const isSuccess = card?.tone === "success";
  const isTwoBlock = Boolean(card && advice);
  const streamedText = streamDone ? streamTarget : streamTarget.slice(0, visibleChars);

  return (
    <div className="uni-msg-in flex items-start gap-2.5">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--secondary)] text-[var(--text)]">
        <span className={streamDone ? "inline-flex" : "uni-pen-writing inline-flex"}>
          <AssistantPenIcon className="h-3.5 w-3.5" />
        </span>
      </div>

      <div className="min-w-0 flex-1 space-y-2.5">
        {/* Top conversational text ONLY when not in clean 2-block (Fact + Plum Advice) mode */}
        {!isTwoBlock && message.text && (
          <div className="text-xs leading-relaxed text-[var(--text)]">
            {streamedText}
            {!streamDone && (
              <span
                aria-hidden="true"
                className="ml-0.5 inline-block h-3 w-[2px] animate-pulse align-middle"
                style={{ backgroundColor: "var(--tea-accent)" }}
              />
            )}
          </div>
        )}

        {/* BLOCK 1: Crisp Paper Fact Card */}
        {card && (isTwoBlock || streamDone) && (
          <div
            className="uni-card-reveal rounded-xl border p-4"
            style={{
              backgroundColor: isSecurity
                ? "var(--coral-bg)"
                : isSuccess
                ? "var(--mint-bg)"
                : "var(--card)",
              borderColor: isSecurity
                ? "var(--coral)"
                : isSuccess
                ? "var(--mint-border)"
                : "var(--border)",
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div
                  className="font-mono text-[10px] font-bold uppercase tracking-wider"
                  style={{
                    color: isSecurity
                      ? "var(--coral)"
                      : isSuccess
                      ? "var(--mint)"
                      : "var(--muted)",
                  }}
                >
                  {card.tag}
                </div>
                <div className="mt-0.5 font-display text-sm font-extrabold text-[var(--text)]">
                  {card.title}
                </div>
                {card.meta && <div className="mt-0.5 text-[11px] text-[var(--muted)]">{card.meta}</div>}
              </div>

              {card.metric && (
                <div
                  className="shrink-0 font-mono text-2xl font-extrabold leading-none tracking-tight"
                  style={{ color: isSecurity ? "var(--coral)" : "var(--text)" }}
                >
                  {card.metric}
                </div>
              )}
            </div>

            {card.lines && card.lines.length > 0 && (
              <div className="mt-3 divide-y divide-dashed divide-[var(--border-strong)] border-t border-dashed border-[var(--border-strong)] pt-1.5 text-xs">
                {card.lines.map((line, i) => {
                  const row = parseLineRow(line);
                  if (row) {
                    return (
                      <div key={i} className="flex items-baseline justify-between gap-4 py-1.5">
                        <span
                          className={`shrink-0 ${
                            row.isTime
                              ? "font-mono font-bold tabular-nums text-[var(--text)]"
                              : "text-[var(--muted)]"
                          }`}
                        >
                          {row.left}
                        </span>
                        <span className="text-right font-semibold text-[var(--text)]">{row.right}</span>
                      </div>
                    );
                  }
                  return (
                    <div key={i} className="py-1.5 leading-relaxed text-[var(--text)]">
                      {line}
                    </div>
                  );
                })}
              </div>
            )}

            {card.actionLabel && card.actionSection && onNavigate && (
              <div className="mt-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate(card.actionSection!)}
                  className="text-[11px] font-bold text-[var(--text)] underline decoration-[var(--border-strong)] underline-offset-4 transition hover:opacity-80"
                >
                  {card.actionLabel}
                </button>
              </div>
            )}
          </div>
        )}

        {/* BLOCK 2: Distinct Matte Plum AI Advice Card (Variant 1) */}
        {advice && (
          <div className="uni-advice-reveal rounded-xl border border-[var(--hero-border)] bg-[var(--hero-bg)] p-4 text-[var(--hero-text)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--tea)]">
                ✦ {t("aiAdviceTag")}
              </span>
              {advice.title && (
                <span className="text-[11px] font-bold text-[var(--hero-muted)]">{advice.title}</span>
              )}
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[var(--hero-text)]">
              {isTwoBlock ? streamedText : advice.text}
              {isTwoBlock && !streamDone && (
                <span
                  aria-hidden="true"
                  className="ml-0.5 inline-block h-3 w-[2px] animate-pulse align-middle bg-[var(--tea)]"
                />
              )}
            </p>

            {advice.links && advice.links.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {advice.links.map((lk, idx) => (
                  <a
                    key={idx}
                    href={lk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--hero-outline-border)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--hero-text)] transition hover:bg-white/15"
                    style={{ backgroundColor: "var(--hero-outline-bg)" }}
                  >
                    <span>{lk.label}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-[var(--tea)]" />
                  </a>
                ))}
              </div>
            )}

            {advice.pills && advice.pills.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {advice.pills.map((pill, idx) => (
                  <span
                    key={idx}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[var(--hero-text)]"
                    style={{ backgroundColor: "var(--hero-badge-bg)" }}
                  >
                    {pill}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const AssistantTypingIndicator: React.FC = () => {
  const { t } = useApp();
  return (
    <div className="uni-msg-in flex items-start gap-2.5" aria-live="polite" aria-label={t("aiTypingLabel")}>
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--rose-bg)] text-[var(--text)]">
        <span className="uni-pen-writing inline-flex">
          <AssistantPenIcon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="inline-flex items-center gap-2.5 rounded-2xl rounded-tl-md border border-[var(--border)] bg-[var(--secondary)] px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <span
            className="uni-typing-dot h-1.5 w-1.5 rounded-full bg-[var(--muted)]"
            style={{ animationDelay: "0ms" }}
          />
          <span
            className="uni-typing-dot h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: "var(--tea-accent)", animationDelay: "160ms" }}
          />
          <span
            className="uni-typing-dot h-1.5 w-1.5 rounded-full bg-[var(--muted)]"
            style={{ animationDelay: "320ms" }}
          />
        </div>
        <span className="text-[11px] font-medium text-[var(--muted)]">{t("aiTypingLabel")}</span>
      </div>
    </div>
  );
};
