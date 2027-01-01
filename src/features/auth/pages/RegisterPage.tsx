import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Alert, Button, FieldError, Input, Label, Panel } from "../../../components/ui";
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
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localErrors, setLocalErrors] = useState<LocalErrors>({});
  const [createdButNotSignedIn, setCreatedButNotSignedIn] = useState(false);

  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setCreatedButNotSignedIn(false);
    const errors: LocalErrors = {};
    if (!isValidName(name)) errors.name = "Name must be 2 to 100 characters.";
    if (!isValidEmail(email)) errors.email = "Enter a valid email address.";
    if (!isValidPassword(password)) errors.password = "Password does not meet all the rules below.";
    setLocalErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      await register.mutateAsync({ name, email, password });
      navigate(from, { replace: true });
    } catch {
      // If registration succeeded but the follow-up login was rate limited,
      // invite the user to sign in instead of retrying automatically.
      setCreatedButNotSignedIn(true);
    }
  };

  const serverErrors = fieldErrors(register.error);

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
        <h2 className="text-xl font-semibold text-slate-900">Create an account</h2>

        {register.error && serverErrors.name === undefined && serverErrors.email === undefined && serverErrors.password === undefined && (
          <div className="mt-4">
            <Alert tone="danger">{register.error instanceof Error ? register.error.message : "Registration failed."}</Alert>
            {createdButNotSignedIn && (
              <p className="mt-2 text-sm text-slate-600">
                If your account was created,{" "}
                <Link to="/login" className="font-semibold text-indigo-700 hover:underline">
                  log in here
                </Link>
                .
              </p>
            )}
          </div>
        )}

        <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
          <div>
            <Label htmlFor="register-name">Name</Label>
            <Input
              id="register-name"
              autoComplete="name"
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

        <p className="mt-5 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-indigo-700 hover:underline">
            Log in
          </Link>
        </p>
      </Panel>
    </div>
  );
}
