import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type ToastTone = "success" | "error" | "info";

export interface ToastInput {
  tone?: ToastTone;
  title: string;
  message?: string;
}

interface ToastItem extends Required<Pick<ToastInput, "tone" | "title">> {
  id: number;
  message?: string;
}

const ToastContext = createContext<((input: ToastInput) => void) | null>(null);

const AUTO_DISMISS_MS = 4500;

const TONE_TEXT: Record<ToastTone, string> = {
  success: "text-emerald-300",
  error: "text-rose-300",
  info: "text-cyan-300",
};

const TONE_DOT: Record<ToastTone, string> = {
  success: "bg-emerald-400",
  error: "bg-rose-400",
  info: "bg-cyan-400",
};

/** Small transient messages shown at the top right (top center on mobile). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((items) => items.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      const id = ++nextId.current;
      const item: ToastItem = {
        id,
        tone: input.tone ?? "info",
        title: input.title,
        message: input.message,
      };
      setToasts((items) => [...items.slice(-3), item]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), AUTO_DISMISS_MS),
      );
    },
    [dismiss],
  );

  useEffect(() => {
    const active = timers.current;
    return () => {
      active.forEach((timer) => clearTimeout(timer));
      active.clear();
    };
  }, []);

  const value = useMemo(() => toast, [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-4 top-4 z-50 mx-auto flex w-auto max-w-sm flex-col gap-2 sm:left-auto sm:right-4 sm:mx-0"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            role="status"
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-white/10 bg-slate-900/95 p-3.5 text-sm shadow-2xl shadow-black/50 ring-1 ring-white/5 backdrop-blur-xl"
          >
            <span
              aria-hidden="true"
              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${TONE_DOT[item.tone]}`}
            />
            <div className="min-w-0 flex-1">
              <p className={`font-semibold ${TONE_TEXT[item.tone]}`}>
                {item.title}
              </p>
              {item.message && (
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{item.message}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="-mr-1 -mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-500 transition hover:bg-white/10 hover:text-slate-200"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
