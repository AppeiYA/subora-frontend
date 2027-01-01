import { PASSWORD_RULES } from "../../../lib/validation";

export function PasswordRules({ password }: { password: string }) {
  return (
    <ul className="mt-2 space-y-1 rounded-xl bg-slate-50 p-3 text-xs">
      {PASSWORD_RULES.map((rule) => {
        const ok = rule.test(password);
        return (
          <li key={rule.label} className={`flex items-center gap-2 ${ok ? "text-emerald-700" : "text-slate-600"}`}>
            <span aria-hidden="true">{ok ? "✓" : "○"}</span>
            <span>{rule.label}</span>
          </li>
        );
      })}
    </ul>
  );
}
