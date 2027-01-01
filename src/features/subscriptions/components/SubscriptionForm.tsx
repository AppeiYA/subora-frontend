import { useState, type FormEvent } from "react";
import { useToast } from "../../../components/Toast";
import { Alert, Button, FieldError, Input, Label, Panel, Select } from "../../../components/ui";
import { isValidCalendarDate, todayCalendarDate } from "../../../lib/dates";
import { parseMoneyToMinor } from "../../../lib/money";
import { fieldErrors, isApiError } from "../../../services/http/errors";
import { useCreateSubscription } from "../hooks/useSubscriptions";

interface FormErrors {
  name?: string;
  amount?: string;
  nextBillingDate?: string;
}

export function SubscriptionForm() {
  const create = useCreateSubscription();
  const toast = useToast();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [nextBillingDate, setNextBillingDate] = useState(todayCalendarDate());
  const [isTrial, setIsTrial] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const local: FormErrors = {};
    if (name.trim().length < 1 || name.trim().length > 100) {
      local.name = "Enter a name between 1 and 100 characters.";
    }
    const amountMinor = parseMoneyToMinor(amount);
    if (amountMinor === null) {
      local.amount = "Enter a USD amount greater than 0 (for example 12.99).";
    }
    if (!isValidCalendarDate(nextBillingDate)) {
      local.nextBillingDate = "Choose a valid date.";
    }
    setErrors(local);
    if (amountMinor === null || Object.keys(local).length > 0) return;

    const trimmedName = name.trim();
    try {
      await create.mutateAsync({
        name: trimmedName,
        amountMinor,
        billingCycle,
        nextBillingDate,
        isTrial,
      });
      toast({
        tone: "success",
        title: "Subscription added",
        message: `${trimmedName} is now tracked.`,
      });
      setName("");
      setAmount("");
      setBillingCycle("monthly");
      setNextBillingDate(todayCalendarDate());
      setIsTrial(false);
      setErrors({});
    } catch {
      // Errors shown from the mutation state.
    }
  };

  const serverErrors = fieldErrors(create.error);
  const generalError =
    create.error && isApiError(create.error) && create.error.details.length === 0
      ? create.error.message
      : create.error && !isApiError(create.error)
        ? String(create.error)
        : null;

  return (
    <Panel className="lg:sticky lg:top-24">
      <h2 className="text-lg font-semibold text-slate-100">Add a subscription</h2>
      <p className="mt-1 text-sm text-slate-400">
        Track a paid plan or a free trial. Subora does not cancel subscriptions for you.
      </p>

      {generalError && (
        <div className="mt-4">
          <Alert tone="danger">{generalError}</Alert>
        </div>
      )}

      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <div>
          <Label htmlFor="sub-name">Name</Label>
          <Input
            id="sub-name"
            value={name}
            maxLength={100}
            placeholder="Streaming plan"
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(errors.name ?? serverErrors.name)}
          />
          <FieldError message={errors.name ?? serverErrors.name} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="sub-amount">{isTrial ? "Price after trial (USD)" : "Price (USD)"}</Label>
            <Input
              id="sub-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              placeholder="12.99"
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={Boolean(errors.amount ?? serverErrors.amount_minor)}
            />
            <FieldError message={errors.amount ?? serverErrors.amount_minor} />
          </div>

          <div>
            <Label htmlFor="sub-cycle">Billing cycle</Label>
            <Select
              id="sub-cycle"
              value={billingCycle}
              onChange={(e) => setBillingCycle(e.target.value as "monthly" | "yearly")}
              aria-invalid={Boolean(serverErrors.billing_cycle)}
            >
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly (1/12 per month)</option>
            </Select>
            <FieldError message={serverErrors.billing_cycle} />
          </div>
        </div>

        <div>
          <Label htmlFor="sub-date">
            {isTrial ? "Trial ends / first charge date" : "Next billing date"}
          </Label>
          <Input
            id="sub-date"
            type="date"
            value={nextBillingDate}
            onChange={(e) => setNextBillingDate(e.target.value)}
            aria-invalid={Boolean(errors.nextBillingDate ?? serverErrors.next_billing_date)}
          />
          <FieldError message={errors.nextBillingDate ?? serverErrors.next_billing_date} />
          <p className="mt-1 text-xs text-slate-500">Treated as a calendar date, not a timestamp.</p>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-white/5 p-3 text-sm text-slate-300 ring-1 ring-white/10 transition hover:bg-white/10">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-white/15 text-emerald-500"
            checked={isTrial}
            onChange={(e) => setIsTrial(e.target.checked)}
          />
          <span>
            <strong className="font-medium">This is a free trial</strong>
            <span className="block text-xs text-slate-500">
              We will show the amount above as the price after the trial ends.
            </span>
          </span>
        </label>

        <Button type="submit" className="w-full sm:w-auto" disabled={create.isPending}>
          {create.isPending ? "Saving…" : "Add subscription"}
        </Button>
      </form>
    </Panel>
  );
}
