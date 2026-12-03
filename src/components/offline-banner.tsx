"use client";

import { useEffect, useState } from "react";

export function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    function sync() {
      setOffline(!navigator.onLine);
    }
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="border-b border-rose-200 bg-rose-100 px-3 py-1.5 text-center text-[11px] leading-snug text-rose-800 sm:px-4 sm:text-xs dark:border-[#5c2a2a] dark:bg-[#3a1818] dark:text-rose-200"
    >
      <span className="sm:hidden">Jsi offline — uložené recepty.</span>
      <span className="hidden sm:inline">
        Jsi offline — zobrazuji uložené recepty.
      </span>
    </div>
  );
}
