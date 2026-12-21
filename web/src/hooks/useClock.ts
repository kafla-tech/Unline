import { useEffect, useState } from "react";

export function useClock(locale: string = "ru-RU"): string {
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString(locale));

  useEffect(() => {
    setClock(new Date().toLocaleTimeString(locale));
    const timer = window.setInterval(() => {
      setClock(new Date().toLocaleTimeString(locale));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [locale]);

  return clock;
}
