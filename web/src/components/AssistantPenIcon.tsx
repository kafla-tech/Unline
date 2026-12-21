import React from "react";

interface AssistantPenIconProps {
  className?: string;
  size?: number;
}

export const AssistantPenIcon: React.FC<AssistantPenIconProps> = ({ className = "h-4 w-4", size }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`uni-ai-svg ${className}`}
    aria-hidden="true"
  >
    <path d="M12 19l7-7 2 2-7 7-3 1 1-3z" />
    <path d="M17 14l-1.5-6.5L3 4l3.5 12.5L13 18" />
    <path d="M3 4l7.6 7.6" />
    <circle cx="11.5" cy="12.5" r="1.4" fill="currentColor" stroke="none" />
    <path
      className="uni-ai-spark"
      d="M19.5 3L20.1 4.9L22 5.5L20.1 6.1L19.5 8L18.9 6.1L17 5.5L18.9 4.9L19.5 3Z"
      fill="var(--tea-accent, var(--tea))"
      stroke="var(--tea-accent, var(--tea))"
      strokeWidth="1"
    />
  </svg>
);
