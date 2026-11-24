import { useState, useEffect, useRef } from "react";
import { useNavigation } from "../lib/useNavigation";

export function TopLoader() {
  const { isNavigating } = useNavigation();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => {
    if (isNavigating) {
      setVisible(true);
      setProgress(10);
      timerRef.current = setInterval(() => {
        setProgress((p) => Math.min(p + Math.random() * 15, 85));
      }, 300);
    } else {
      setProgress(100);
      setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 400);
    }
    return () => clearInterval(timerRef.current);
  }, [isNavigating]);

  if (!visible) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[100] h-[2px]">
      <div
        className="h-full bg-gradient-to-r from-sky-500 via-blue-500 to-emerald-500 transition-all duration-500 ease-out shadow-lg shadow-sky-500/30"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
