import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useFallbackActive } from "../../../app/useFallback";
import { FallbackBanner } from "../../../components/FallbackBanner";
import { useToast } from "../../../components/Toast";
import { Alert, BrandMark, Button, FieldError, Input, Label, Panel } from "../../../components/ui";
import { env } from "../../../lib/env";
import { isValidEmail } from "../../../lib/validation";
import { fieldErrors, isApiError } from "../../../services/http/errors";
import { MOCK_DEMO_EMAIL, MOCK_DEMO_PASSWORD } from "../../../services/auth.mock";
import { useLogin } from "../hooks/useAuth";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useLogin();
  const toast = useToast();
  const fallbackActive = useFallbackActive();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localErrors, setLocalErrors] = useState<{ email?: string; password?: string }>({});

  const from = (location.state as { from?: string } | null)?.from ?? "/dashboard";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors: typeof localErrors = {};
    if (!isValidEmail(email)) errors.email = "Enter a valid email address.";
    if (!password) errors.password = "Enter your password.";
    setLocalErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      await login.mutateAsync({ email, password });
      toast({ tone: "success", title: "Signed in", message: "Welcome back." });
      navigate(from, { replace: true });
    } catch {
      // Error is rendered below from the mutation state.
    }
  };

  const serverErrors = fieldErrors(login.error);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 py-8 sm:py-14">
      {env.demoMode && (
        <div className="mb-4 rounded-xl bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-amber-100">
          Demo: no real money
        </div>
      )}

      <div className="mb-6 flex flex-col items-center text-center">
        <BrandMark size="lg" />
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-100">Subora</h1>
        <p className="mt-1 text-sm text-slate-400">Guard your free trials with a virtual card.</p>
      </div>

      {fallbackActive && (
        <div className="mb-4 overflow-hidden rounded-xl border border-amber-400/40">
          <FallbackBanner />
        </div>
      )}

      <Panel className="shadow-xl shadow-black/30">
        <h2 className="text-xl font-semibold text-slate-100">Log in</h2>
        <p className="mt-1 text-sm text-slate-500">Welcome back. Enter your details to continue.</p>

        {fallbackActive && (
          <div className="mt-4">
            <Alert tone="warning" title="Demo account">
              <p>
                Use <strong>{MOCK_DEMO_EMAIL}</strong> and <strong>{MOCK_DEMO_PASSWORD}</strong>{" "}
                while the backend is unavailable.
              </p>
            </Alert>
          </div>
        )}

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
              placeholder="you@example.com"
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
              placeholder="Your password"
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

        <p className="mt-5 text-center text-sm text-slate-400">
          New here?{" "}
          <Link to="/register" className="font-semibold text-emerald-400 hover:underline">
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
