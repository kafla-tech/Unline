import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Moon, Search, Sun, Volume2, VolumeX } from "lucide-react";
import { AssistantPenIcon } from "../components/AssistantPenIcon";
import { useApp } from "../contexts/AppContext";
import { academicService } from "../services";
import type { NotificationItem } from "../types";

interface TopBarProps {
  username: string;
  clock: string;
  dark: boolean;
  assistantActive?: boolean;
  onOpenAssistant?: () => void;
  onOpenCommandPalette: () => void;
  onCopyHandle: () => void;
  onToggleTheme: (event?: React.MouseEvent<HTMLElement>) => void;
  onOpenNotifications: () => void;
}

const SOUND_MUTED_STORAGE_KEY = "uniline_notifications_muted";

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Audio playback is optional and may be blocked by browser policy
  }
}

export const TopBar: React.FC<TopBarProps> = ({
  username,
  clock,
  dark,
  assistantActive = false,
  onOpenAssistant,
  onOpenCommandPalette,
  onCopyHandle,
  onToggleTheme,
  onOpenNotifications,
}) => {
  const { t } = useApp();
  const [muted, setMuted] = useState<boolean>(() => localStorage.getItem(SOUND_MUTED_STORAGE_KEY) === "true");
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [popoverClosing, setPopoverClosing] = useState(false);
  const [ringing, setRinging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [previewItems, setPreviewItems] = useState<NotificationItem[]>([]);

  const bellWrapRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const ringTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await academicService.getNotifications();
      setUnreadCount(res.unread_count ?? 0);
      const sorted = [...(res.items ?? [])].sort((a, b) => Number(a.is_read) - Number(b.is_read));
      setPreviewItems(sorted.slice(0, 2));
    } catch {
      // Keep previous preview quietly if request fails
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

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

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      if (ringTimerRef.current) window.clearTimeout(ringTimerRef.current);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const closePopover = useCallback(() => {
    if (!popoverOpen || popoverClosing) return;
    setPopoverClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setPopoverOpen(false);
      setPopoverClosing(false);
    }, 150);
  }, [popoverOpen, popoverClosing]);

  const togglePopover = () => {
    if (popoverOpen) {
      closePopover();
    } else {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      setPopoverClosing(false);
      setPopoverOpen(true);
      void loadNotifications();
    }
  };

  useEffect(() => {
    if (!popoverOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (bellWrapRef.current && !bellWrapRef.current.contains(e.target as Node)) {
        closePopover();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePopover();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [popoverOpen, closePopover]);

  const handleSetMuted = (nextMuted: boolean) => {
    if (muted === nextMuted) return;
    setMuted(nextMuted);
    localStorage.setItem(SOUND_MUTED_STORAGE_KEY, String(nextMuted));
    window.dispatchEvent(new CustomEvent("uniline:sound-change", { detail: { muted: nextMuted } }));

    if (!nextMuted) {
      setRinging(true);
      playSoftChime();
      if (ringTimerRef.current) window.clearTimeout(ringTimerRef.current);
      ringTimerRef.current = window.setTimeout(() => setRinging(false), 560);
    } else {
      setRinging(false);
    }
  };

  const handleCopy = () => {
    onCopyHandle();
    setCopied(true);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1400);
  };

  const handleGoToNotifications = () => {
    closePopover();
    onOpenNotifications();
  };

  return (
    <header className="relative z-30 grid grid-cols-12 items-center gap-3">
      {/* Left: Quick AI Pen Trigger + Shifted Live Clock */}
      <div className="col-span-3 flex items-center gap-2.5 sm:col-span-4">
        {onOpenAssistant && (
          <button
            type="button"
            onClick={onOpenAssistant}
            title={t("quickAssistantTitle")}
            className={`uni-ai-trigger flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition active:scale-95 ${
              assistantActive
                ? "border-[var(--border-strong)] bg-[var(--rose-bg)] text-[var(--text)]"
                : "border-[var(--border)] bg-[var(--card)] text-[var(--text)] hover:border-[var(--border-strong)]"
            }`}
          >
            <AssistantPenIcon className="h-[18px] w-[18px]" />
          </button>
        )}

        <div className="hidden min-w-0 items-center gap-2 text-xs sm:flex">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--tea)]" />
          <span className="font-mono font-bold text-[var(--text)]">{clock}</span>
          <span className="truncate text-[var(--muted)]">· {t("weekShort")}</span>
        </div>
      </div>

      {/* Center: Focus Search ⌘K */}
      <div className="col-span-6 sm:col-span-4">
        <button
          onClick={onOpenCommandPalette}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 py-2 text-xs text-[var(--muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
        >
          <span className="flex min-w-0 items-center gap-2">
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{t("quickSearchPlaceholder")}</span>
          </span>
          <kbd className="shrink-0 rounded-md bg-[var(--secondary)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text)]">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right: Handle + Theme + Animated Bell Popover */}
      <div className="col-span-3 flex items-center justify-end gap-1 sm:col-span-4">
        <button
          onClick={handleCopy}
          title={t("copyLogin")}
          className="hidden items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-mono text-xs font-semibold text-[var(--muted)] transition hover:bg-[var(--nav-hover-pill)] hover:text-[var(--text)] active:scale-95 md:inline-flex"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[var(--mint)]" />
              <span className="text-[var(--text)]">{t("copied")}</span>
            </>
          ) : (
            <span>@{username}</span>
          )}
        </button>

        <button
          onClick={onToggleTheme}
          title={t("switchTheme")}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text)] transition hover:bg-[var(--nav-hover-pill)] active:scale-95"
        >
          {dark ? <Sun className="h-4 w-4 text-[var(--tea)]" /> : <Moon className="h-4 w-4 text-[var(--plum)]" />}
        </button>

        {/* Bell + Sound/Mute Animated Popover */}
        <div ref={bellWrapRef} className="relative">
          <button
            onClick={togglePopover}
            aria-expanded={popoverOpen}
            aria-haspopup="dialog"
            title={`${t("notifications")}: ${muted ? t("soundOffBadge") : t("soundOnBadge")}`}
            className={`relative flex h-9 w-9 items-center justify-center rounded-xl transition active:scale-95 ${
              popoverOpen
                ? "bg-[var(--rose-bg)] text-[var(--text)]"
                : muted
                ? "text-[var(--muted)] hover:bg-[var(--nav-hover-pill)] hover:text-[var(--text)]"
                : "text-[var(--text)] hover:bg-[var(--nav-hover-pill)]"
            }`}
          >
            {ringing && (
              <span
                aria-hidden="true"
                className="uni-sound-wave pointer-events-none absolute inset-0 rounded-xl border-2 border-[var(--tea)]"
              />
            )}

            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={ringing ? "uni-bell-ringing" : ""}
            >
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              <line
                x1="3"
                y1="3"
                x2="21"
                y2="21"
                stroke="var(--coral)"
                strokeWidth="2.3"
                className={`uni-bell-slash ${muted ? "is-muted" : ""}`}
              />
            </svg>

            {unreadCount > 0 && (
              <span
                className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full transition-colors duration-200"
                style={{
                  backgroundColor: muted ? "var(--border-strong)" : "var(--tea)",
                  boxShadow: "0 0 0 2px var(--bg)",
                }}
              />
            )}
          </button>

          {popoverOpen && (
            <div
              role="dialog"
              aria-label="Настройки звука и уведомления"
              className={`absolute right-0 mt-2.5 w-[296px] rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3.5 shadow-[0_14px_36px_rgba(0,0,0,0.22)] ${
                popoverClosing ? "uni-popover-leave" : "uni-popover-enter"
              }`}
            >
              {/* Popover Header */}
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-[var(--text)]">{t("notifications")}</span>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-[var(--rose-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text)]">
                      {unreadCount}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider transition-colors ${
                    muted ? "text-[var(--coral)]" : "text-[var(--muted)]"
                  }`}
                >
                  {muted ? t("soundOffBadge") : t("soundOnBadge")}
                </span>
              </div>

              {/* Animated Sound / Mute Segmented Switch */}
              <div className="mt-3">
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                  {t("notifModeTitle")}
                </div>
                <div className="relative grid grid-cols-2 rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-1">
                  <span
                    aria-hidden="true"
                    className="uni-mode-thumb pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-lg bg-[var(--rose-bg)]"
                    style={{ transform: `translateX(${muted ? "100%" : "0%"})` }}
                  />
                  <button
                    type="button"
                    onClick={() => handleSetMuted(false)}
                    className={`relative z-10 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs transition-colors ${
                      !muted ? "font-bold text-[var(--text)]" : "font-medium text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    {t("soundOn")}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetMuted(true)}
                    className={`relative z-10 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs transition-colors ${
                      muted ? "font-bold text-[var(--text)]" : "font-medium text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    <VolumeX className="h-3.5 w-3.5" />
                    {t("soundOff")}
                  </button>
                </div>
              </div>

              {/* Compact Latest Notifications Preview */}
              <div className="mt-3 divide-y divide-dashed divide-[var(--border-strong)]">
                {previewItems.length === 0 ? (
                  <div className="py-2.5 text-center text-xs text-[var(--muted)]">{t("noNotifYet")}</div>
                ) : (
                  previewItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={handleGoToNotifications}
                      className="flex w-full items-start gap-2 py-2 text-left transition-opacity first:pt-1 hover:opacity-80"
                    >
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: item.is_read ? "var(--border-strong)" : "var(--tea)",
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-[var(--text)]">{item.title}</div>
                        <div className="truncate text-[11px] text-[var(--muted)]">{item.body}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>

              {/* Navigate to Notifications */}
              <button
                type="button"
                onClick={handleGoToNotifications}
                className="mt-2.5 flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2 text-xs font-bold text-[var(--text)] transition hover:border-[var(--border-strong)]"
              >
                <span>{t("goToNotifications")}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
