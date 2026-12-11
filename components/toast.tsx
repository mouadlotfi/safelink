"use client";

import { createContext, useContext, useState, useCallback, useEffect, useRef, type ReactNode } from "react";
import clsx from "clsx";
import { IconCheck, IconCopy } from "./icons";

export type ToastType = "success" | "info" | "error";

type Toast = {
  id: string;
  message: string;
  type: ToastType;
  exiting?: boolean;
};

type ToastContextValue = {
  showToast: (message: string, type?: ToastType) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);
const TOAST_DURATION_MS = 3000;
const EXIT_DURATION_MS = 200;

const createToastId = (): string =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const showToast = useCallback((message: string, type: ToastType = "success") => {
    const id = createToastId();
    const nextToast: Toast = { id, message, type };

    setToasts((current) =>
      [
        ...current.filter((toast) => !(toast.message === message && toast.type === type)),
        nextToast,
      ].slice(-3)
    );

    const schedule = (fn: () => void, delay: number) => {
      const timer = window.setTimeout(() => {
        timersRef.current.delete(timer);
        fn();
      }, delay);
      timersRef.current.add(timer);
    };

    schedule(() => {
      setToasts((current) =>
        current.map((toast) => (toast.id === id ? { ...toast, exiting: true } : toast))
      );
    }, TOAST_DURATION_MS - EXIT_DURATION_MS);

    schedule(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, TOAST_DURATION_MS);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <ToastContainer toasts={toasts} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return context;
}

function ToastContainer({ toasts }: { toasts: Toast[] }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className="toast-stack pointer-events-none fixed inset-x-0 z-50 flex flex-col items-center px-4"
    >
      {toasts.map((toast) => (
        <div key={toast.id} className={clsx("toast-row", toast.exiting && "toast-row-exit")}>
          <div className="toast-row-inner">
            <div
              className={clsx(
                "toast animate-slide-up pointer-events-auto flex items-center gap-3 border bg-[var(--surface)] px-4 py-3",
                toast.exiting && "toast-exit",
                toast.type === "success" && "border-[rgba(52,211,153,0.3)]",
                toast.type === "error" && "border-[rgba(248,113,113,0.3)]",
                toast.type === "info" && "border-[rgba(59,130,246,0.3)]"
              )}
            >
              <div
                className={clsx(
                  "flex h-6 w-6 items-center justify-center border",
                  toast.type === "success" && "border-[rgba(52,211,153,0.25)] bg-[rgba(52,211,153,0.08)] text-[var(--success)]",
                  toast.type === "error" && "border-[rgba(248,113,113,0.25)] bg-[rgba(248,113,113,0.08)] text-[var(--error)]",
                  toast.type === "info" && "border-[rgba(59,130,246,0.25)] bg-[rgba(59,130,246,0.08)] text-[var(--accent)]"
                )}
              >
                {toast.type === "success" && <IconCheck className="h-3.5 w-3.5" />}
                {toast.type === "info" && <IconCopy className="h-3.5 w-3.5" />}
                {toast.type === "error" && <span className="text-xs leading-none">!</span>}
              </div>
              <p className="text-[12px] text-[var(--text)]">{toast.message}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
