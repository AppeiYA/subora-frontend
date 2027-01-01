import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useFallbackActive } from "../../../app/useFallback";
import { FallbackBanner } from "../../../components/FallbackBanner";
import { useToast } from "../../../components/Toast";
import { Alert, BrandMark, Button, FieldError, Input, Label, Panel } from "../../../components/ui";
import { env } from "../../../lib/env";
import { isValidEmail, isValidName, isValidPassword } from "../../../lib/validation";
import { fieldErrors } from "../../../services/http/errors";
import { PasswordRules } from "../components/PasswordRules";
import { useRegister } from "../hooks/useAuth";

interface LocalErrors {
  name?: string;
  email?: string;
  password?: string;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const register = useRegister();
  const toast = useToast();
  const fallbackActive = useFallbackActive();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localErrors, setLocalErrors] = useState<LocalErrors>({});

  const from = (location.state as { from?: string } | null)?.from ?? "/dashboard";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const errors: LocalErrors = {};
    if (!isValidName(name)) errors.name = "Name must be 2 to 100 characters.";
    if (!isValidEmail(email)) errors.email = "Enter a valid email address.";
    if (!isValidPassword(password)) errors.password = "Password does not meet all the rules below.";
    setLocalErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      await register.mutateAsync({ name, email, password });
      toast({ tone: "success", title: "Account created", message: "Welcome to Subora." });
      navigate(from, { replace: true });
    } catch {
      // Error is rendered below from the mutation state.
    }
  };

  const serverErrors = fieldErrors(register.error);
  const showGeneralError =
    register.error !== null &&
    serverErrors.name === undefined &&
    serverErrors.email === undefined &&
    serverErrors.password === undefined;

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
        <h2 className="text-xl font-semibold text-slate-100">Create an account</h2>
        <p className="mt-1 text-sm text-slate-500">Track trials and keep a guard card on standby.</p>

        {showGeneralError && (
          <div className="mt-4">
            <Alert tone="danger">
              {register.error instanceof Error ? register.error.message : "Registration failed."}
            </Alert>
          </div>
        )}

        <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
          <div>
            <Label htmlFor="register-name">Name</Label>
            <Input
              id="register-name"
              autoComplete="name"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(localErrors.name || serverErrors.name)}
            />
            <FieldError message={localErrors.name ?? serverErrors.name} />
          </div>

          <div>
            <Label htmlFor="register-email">Email</Label>
            <Input
              id="register-email"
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
            <Label htmlFor="register-password">Password</Label>
            <Input
              id="register-password"
              type="password"
              autoComplete="new-password"
              placeholder="Create a strong password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(localErrors.password || serverErrors.password)}
            />
            <FieldError message={localErrors.password ?? serverErrors.password} />
            <PasswordRules password={password} />
          </div>

          <Button type="submit" className="w-full" disabled={register.isPending}>
            {register.isPending ? "Creating account…" : "Create account"}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-400">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-emerald-400 hover:underline">
            Log in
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
