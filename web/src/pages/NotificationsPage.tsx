import React, { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { academicService, getErrorMessage } from "../services";
import type { NotificationsResponse } from "../types";

export const NotificationsPage: React.FC = () => {
  const { notify } = useApp();
  const [data, setData] = useState<NotificationsResponse>({ unread_count: 0, items: [] });

  const load = () => academicService.getNotifications().then(setData).catch(() => {});

  useEffect(() => {
    load();
  }, []);

  const readAll = async () => {
    try {
      await academicService.markAllNotificationsRead();
      notify("Все уведомления прочитаны", "success");
      load();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка обновления уведомлений"), "error");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-extrabold">
          <Bell className="h-4 w-4 text-[var(--text)]" /> Непрочитанных: {data.unread_count}
        </div>
        <button onClick={readAll} className="uni-secondary rounded-xl px-3 py-1.5 text-xs font-bold hover:border-[var(--border-strong)]">
          Прочитать все
        </button>
      </div>
      <div className="space-y-2.5">
        {data.items.map((n) => (
          <div
            key={n.id}
            className="uni-card p-4"
            style={{
              borderLeftWidth: 4,
              borderLeftColor: n.is_read ? "var(--border)" : "var(--plum-soft)",
              opacity: n.is_read ? 0.78 : 1,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-extrabold">{n.title}</span>
              <span className="text-[10px] text-[var(--muted)]">{new Date(n.created_at).toLocaleString()}</span>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">{n.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
