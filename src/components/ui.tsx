import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-b from-emerald-400 to-emerald-500 text-emerald-950 shadow-lg shadow-emerald-500/20 hover:from-emerald-300 hover:to-emerald-400 active:from-emerald-400 active:to-emerald-500 disabled:from-emerald-800 disabled:to-emerald-900 disabled:text-emerald-200/60 disabled:shadow-none",
  secondary:
    "bg-white/5 text-slate-100 ring-1 ring-white/15 backdrop-blur hover:bg-white/10 active:bg-white/15 disabled:text-slate-500 disabled:ring-white/5",
  danger:
    "bg-rose-500 text-white shadow-lg shadow-rose-500/20 hover:bg-rose-400 active:bg-rose-600 disabled:bg-rose-900 disabled:text-rose-300/60 disabled:shadow-none",
  ghost: "text-emerald-400 hover:bg-emerald-400/10 active:bg-emerald-400/15 disabled:text-slate-600",
};

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-offset-2 disabled:cursor-not-allowed ${BUTTON_STYLES[variant]} ${className}`}
      {...props}
    />
  );
}

const FIELD_STYLES =
  "min-h-11 w-full rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-base text-slate-100 shadow-inner shadow-black/30 transition placeholder:text-slate-500 focus:border-emerald-400/70 focus:outline-none focus:ring-4 focus:ring-emerald-400/15 disabled:bg-white/5 disabled:text-slate-500 aria-invalid:border-rose-400/70 aria-invalid:focus:ring-rose-400/15";

export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${FIELD_STYLES} ${className}`} {...props} />;
}

export function Select({ className = "", ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={`${FIELD_STYLES} ${className}`} {...props} />;
}

export function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-300">
      {children}
    </label>
  );
}

export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 text-sm text-rose-400" role="alert">
      {message}
    </p>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-2xl border border-white/10 bg-slate-900/60 p-5 shadow-xl shadow-black/30 backdrop-blur-sm sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

const BADGE_STYLES: Record<string, string> = {
  neutral: "bg-white/5 text-slate-300 ring-1 ring-white/10",
  success: "bg-emerald-400/10 text-emerald-300 ring-1 ring-emerald-400/30",
  warning: "bg-amber-400/10 text-amber-300 ring-1 ring-amber-400/30",
  danger: "bg-rose-500/10 text-rose-300 ring-1 ring-rose-400/30",
  info: "bg-cyan-400/10 text-cyan-300 ring-1 ring-cyan-400/30",
};

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: keyof typeof BADGE_STYLES;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${BADGE_STYLES[tone]}`}
    >
      {children}
    </span>
  );
}

export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warning" | "danger" | "success";
  title?: string;
  children: ReactNode;
}) {
  const styles = {
    info: "border-cyan-400/25 bg-cyan-400/10 text-cyan-100",
    warning: "border-amber-400/30 bg-amber-400/10 text-amber-100",
    danger: "border-rose-400/30 bg-rose-500/10 text-rose-100",
    success: "border-emerald-400/30 bg-emerald-400/10 text-emerald-100",
  };
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`rounded-xl border p-4 text-sm ${styles[tone]}`}
    >
      {title && <p className="mb-1 font-semibold">{title}</p>}
      <div className="space-y-1 leading-relaxed opacity-90">{children}</div>
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {actions}
    </header>
  );
}

/** Brand mark used on the landing page, auth screens and in the app header. */
export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dimensions =
    size === "lg" ? "h-12 w-12 text-xl" : size === "sm" ? "h-8 w-8 text-sm" : "h-9 w-9 text-base";
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-300 via-emerald-400 to-cyan-500 font-bold text-emerald-950 shadow-lg shadow-emerald-500/25 ${dimensions}`}
    >
      S
    </span>
  );
}
