import React, { useEffect, useState } from "react";
import { useApp } from "../contexts/AppContext";
import { academicService, getErrorMessage } from "../services";
import type { AnnouncementItem } from "../types";

export const AnnouncementsPage: React.FC = () => {
  const { user, notify } = useApp();
  const [items, setItems] = useState<AnnouncementItem[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const load = () => academicService.getAnnouncements().then(setItems).catch(() => {});

  useEffect(() => {
    load();
  }, []);

  const publish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await academicService.createAnnouncement({ title, content, target_type: "UNIVERSITY" });
      setTitle("");
      setContent("");
      notify("Объявление опубликовано", "success");
      load();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка публикации объявления"), "error");
    }
  };

  return (
    <div className="space-y-4">
      {user?.role === "ADMIN" && (
        <form onSubmit={publish} className="uni-card space-y-3 p-4">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Заголовок объявления" className="uni-input w-full p-2.5 text-xs" />
          <textarea required value={content} onChange={(e) => setContent(e.target.value)} placeholder="Текст объявления..." rows={3} className="uni-input w-full p-2.5 text-xs" />
          <button type="submit" className="uni-btn-tea rounded-xl px-4 py-2 text-xs font-extrabold">
            Опубликовать для университета
          </button>
        </form>
      )}
      <div className="space-y-3">
        {items.map((a) => (
          <div key={a.id} className="uni-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold">{a.title}</h3>
              <span className="rounded-md bg-[var(--blue-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--blue)]">
                {a.target_type}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">{a.content}</p>
            <div className="mt-3 text-[11px] text-[var(--muted)]">
              {a.author_name} · {new Date(a.created_at).toLocaleString()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
