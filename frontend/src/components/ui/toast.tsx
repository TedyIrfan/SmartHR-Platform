"use client";

import { useState, useCallback, useEffect } from "react";
import { cn } from "@/lib/utils";

interface Toast {
  id: number;
  message: string;
  type: "success" | "error";
}

let _addToast: ((msg: string, type: "success" | "error") => void) | null = null;

export function toast(message: string, type: "success" | "error" = "success") {
  _addToast?.(message, type);
}

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const add = useCallback((message: string, type: "success" | "error") => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);

  useEffect(() => { _addToast = add; return () => { _addToast = null; }; }, [add]);

  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div key={t.id}
          className={cn(
            "px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white pointer-events-auto",
            "animate-in slide-in-from-right-4 fade-in duration-200",
            t.type === "success" ? "bg-emerald-500" : "bg-red-500"
          )}>
          {t.message}
        </div>
      ))}
    </div>
  );
}
