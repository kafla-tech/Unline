import React from "react";

export const UniLineLogo: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="ulWebGrad" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="var(--mint)" />
        <stop offset="100%" stopColor="var(--blue)" />
      </linearGradient>
    </defs>
    <path
      d="M10 7v21a14 14 0 0 0 28 0V15M20 7v21a4 4 0 0 0 8 0V15"
      stroke="url(#ulWebGrad)"
      strokeWidth="5.5"
      strokeLinecap="round"
    />
    <circle cx="38" cy="8.5" r="3.5" fill="var(--mint)" />
  </svg>
);

const BARCODE_PATTERN = [3,1,2,1,4,1,1,2,3,1,2,2,1,3,1,1,2,4,1,2,1,3,1,2,1,1,3,2,1,4,1,2,1,3,2,1,2,1,3,1,2,3];

export interface MetroPassProps {
  stationIndex: number;
  totalStations: number;
  subjectName: string;
  colorHex: string;
  timeRange: string;
  roomLabel: string;
  teacherName: string;
  groupName: string;
  lessonType: string;
  role: "ADMIN" | "TEACHER" | "STUDENT";
  perfBg?: string;
}

export const MetroPassTicket: React.FC<MetroPassProps> = ({
  stationIndex,
  totalStations,
  subjectName,
  colorHex,
  timeRange,
  roomLabel,
  teacherName,
  groupName,
  lessonType,
  role,
  perfBg = "var(--bg)",
}) => (
  <div className="pass-ticket" style={{ ["--perf-bg" as any]: perfBg }}>
    <div className="px-5 pb-4 pt-5" style={{ backgroundColor: colorHex || "#63E6C2" }}>
      <div className="font-display text-[11px] font-extrabold uppercase tracking-wider text-[#08151D]/80">
        СТАНЦИЯ {stationIndex} ИЗ {totalStations}
      </div>
      <h3 className="mt-1 font-display text-xl font-extrabold leading-tight text-[#08151D]">
        {subjectName}
      </h3>
    </div>

    <div className="space-y-3 px-5 pb-3 pt-4 text-[13px]">
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium text-[#66758F]">Время</span>
        <span className="font-extrabold text-[#0E1525]">{timeRange}</span>
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium text-[#66758F]">Аудитория</span>
        <span className="font-extrabold text-[#0E1525]">{roomLabel}</span>
      </div>
      {role === "TEACHER" ? (
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium text-[#66758F]">Группа</span>
          <span className="font-extrabold text-[#0E1525]">{groupName}</span>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium text-[#66758F]">Преподаватель</span>
          <span className="font-extrabold text-[#0E1525]">{teacherName}</span>
        </div>
      )}
      {role === "ADMIN" && (
        <div className="flex items-center justify-between gap-3">
          <span className="font-medium text-[#66758F]">Группа</span>
          <span className="font-extrabold text-[#0E1525]">{groupName}</span>
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium text-[#66758F]">Тип</span>
        <span className="font-extrabold text-[#0E1525]">{lessonType}</span>
      </div>
    </div>

    <div className="pass-ticket-perf">
      <div className="w-full border-t-2 border-dashed border-[#B9C4D6]" />
    </div>

    <div className="px-5 pb-5 pt-2">
      <div className="flex h-12 items-stretch justify-between gap-[2px]">
        {BARCODE_PATTERN.map((w, idx) => (
          <span key={idx} className="block rounded-[1px] bg-[#0A0D16]" style={{ flex: `${w} 0 ${w * 2}px` }} />
        ))}
      </div>
    </div>
  </div>
);

export const MiniSparkline: React.FC<{ points: string; color: string }> = ({ points, color }) => (
  <svg className="h-6 w-16 shrink-0 opacity-90" viewBox="0 0 70 24" fill="none">
    <path d={points} stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
