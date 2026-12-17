import React, { useEffect, useState } from "react";
import { academicService } from "../services";
import type { AuditLogItem } from "../types";

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);

  useEffect(() => {
    let active = true;
    academicService.getAuditLogs().then((d) => active && setLogs(d)).catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="uni-card overflow-x-auto">
      <table className="uni-table">
        <thead>
          <tr>
            <th>Время</th>
            <th>Пользователь</th>
            <th>Действие</th>
            <th>Сущность</th>
            <th>IP</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id}>
              <td className="font-mono text-[var(--muted)]">{new Date(l.created_at).toLocaleString()}</td>
              <td className="font-bold">{l.actor_username || "system"}</td>
              <td className="font-mono font-bold text-[var(--mint)]">{l.action}</td>
              <td className="text-[var(--muted)]">{l.entity_type}</td>
              <td className="font-mono text-[var(--muted)]">{l.ip_address || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
