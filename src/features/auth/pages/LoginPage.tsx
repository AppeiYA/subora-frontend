import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Alert, Button, FieldError, Input, Label, Panel } from "../../../components/ui";
import { env } from "../../../lib/env";
import { isValidEmail } from "../../../lib/validation";
import { fieldErrors, isApiError } from "../../../services/http/errors";
import { useLogin } from "../hooks/useAuth";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localErrors, setLocalErrors] = useState<{ email?: string; password?: string }>({});

  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors: typeof localErrors = {};
    if (!isValidEmail(email)) errors.email = "Enter a valid email address.";
    if (!password) errors.password = "Enter your password.";
    setLocalErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      await login.mutateAsync({ email, password });
      navigate(from, { replace: true });
    } catch {
      // Error is rendered below from the mutation state.
    }
  };

  const serverErrors = fieldErrors(login.error);

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
      {env.demoMode && (
        <div className="mb-4 rounded-xl bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-amber-950">
          Demo: no real money
        </div>
      )}

      <div className="mb-6 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-indigo-700">Subora</h1>
        <p className="mt-1 text-sm text-slate-600">Guard your free trials with a virtual card.</p>
      </div>

      <Panel>
        <h2 className="text-xl font-semibold text-slate-900">Log in</h2>

        {login.error && !isApiError(login.error) && (
          <div className="mt-4">
            <Alert tone="danger">{String(login.error)}</Alert>
          </div>
        )}
        {login.error && isApiError(login.error) && login.error.details.length === 0 && (
          <div className="mt-4">
            <Alert tone="danger">{login.error.message}</Alert>
          </div>
        )}

        <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
          <div>
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(localErrors.email || serverErrors.email)}
            />
            <FieldError message={localErrors.email ?? serverErrors.email} />
          </div>

          <div>
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(localErrors.password || serverErrors.password)}
            />
            <FieldError message={localErrors.password ?? serverErrors.password} />
          </div>

          <Button type="submit" className="w-full" disabled={login.isPending}>
            {login.isPending ? "Logging in…" : "Log in"}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          New here?{" "}
          <Link to="/register" className="font-semibold text-indigo-700 hover:underline">
            Create an account
          </Link>
        </p>
      </Panel>

      <p className="mt-6 text-center text-xs leading-relaxed text-slate-500">
        Subora does not cancel subscriptions for you. A frozen card is intended to block charges,
        but that is not yet tested against real providers.
      </p>
    </div>
  );
}
