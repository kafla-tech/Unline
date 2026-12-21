import React, { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { useApp } from "../../contexts/AppContext";
import { getErrorMessage, scheduleService } from "../../services";
import type { FreeClassroom } from "../../types";

interface RoomFinderModalProps {
  onClose: () => void;
}

export const RoomFinderModal: React.FC<RoomFinderModalProps> = ({ onClose }) => {
  const { notify } = useApp();
  const [targetDate, setTargetDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:30");
  const [rooms, setRooms] = useState<FreeClassroom[]>([]);

  const searchRooms = useCallback(async () => {
    try {
      const data = await scheduleService.getFreeClassrooms(targetDate, startTime, endTime);
      setRooms(data);
    } catch (e: unknown) {
      notify(getErrorMessage(e, "Ошибка поиска аудиторий"), "error");
    }
  }, [targetDate, startTime, endTime, notify]);

  useEffect(() => {
    searchRooms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="uni-card w-full max-w-2xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-extrabold">Room Finder — Свободные аудитории</h3>
          <button onClick={onClose} className="uni-secondary flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="uni-input px-3 py-2 text-xs" />
          <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="uni-input px-3 py-2 text-xs" />
          <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="uni-input px-3 py-2 text-xs" />
          <button onClick={searchRooms} className="uni-btn-tea rounded-xl px-4 py-2 text-xs font-extrabold">
            Найти
          </button>
        </div>
        <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {rooms.map((r) => (
            <div key={r.id} className="uni-secondary rounded-xl p-3">
              <div className="text-sm font-extrabold text-[var(--text)]">
                {r.building} {r.room_number}
              </div>
              <div className="text-[11px] text-[var(--muted)]">
                Мест: {r.capacity} · {r.classroom_type}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
