"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { useAppTheme } from "@/components/layout/app-shell";
import { updateSystemSetting } from "../../../app/(app)/settings/actions";
import { initialFormActionState } from "@/lib/form-action-state";
import type { SystemSettingsValues } from "@/lib/settings/system-settings";

type SettingKey = keyof SystemSettingsValues;

function SettingSwitch({
  setting,
  label,
  description,
  enabled,
  disabledReason,
}: {
  setting: SettingKey;
  label: string;
  description: string;
  enabled: boolean;
  disabledReason?: string;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(
    async (
      previousState: typeof initialFormActionState,
      formData: FormData
    ) => {
      const result = await updateSystemSetting(previousState, formData);
      if (!result.error) router.refresh();
      return result;
    },
    initialFormActionState
  );

  return (
    <form
      action={action}
      className="flex items-start justify-between gap-5 border-b border-gray-100 py-4 last:border-b-0 last:pb-0"
    >
      <input type="hidden" name="setting" value={setting} />
      <input type="hidden" name="enabled" value={String(!enabled)} />
      <div>
        <p className="text-sm font-semibold text-gray-900">{label}</p>
        <p className="mt-1 text-xs leading-5 text-gray-500">{description}</p>
        {state.message && (
          <p
            role={state.error ? "alert" : "status"}
            className={`mt-2 text-xs ${
              state.error ? "text-red-600" : "text-emerald-700"
            }`}
          >
            {state.message}
          </p>
        )}
      </div>
      <button
        type="submit"
        role="switch"
        aria-checked={enabled}
        aria-label={`${label} ${enabled ? "enabled" : "disabled"}`}
        aria-describedby={
          disabledReason ? "payment-methods-session-notice" : undefined
        }
        title={disabledReason}
        disabled={pending || Boolean(disabledReason)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-4 focus:ring-amber-400/30 disabled:cursor-not-allowed disabled:opacity-40 ${
          enabled ? "bg-amber-500" : "bg-gray-300"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
            enabled ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
    </form>
  );
}

export function SettingsManager({
  settings,
  hasOpenSession,
}: {
  settings: SystemSettingsValues;
  hasOpenSession: boolean;
}) {
  const { theme, setTheme } = useAppTheme();
  const enabledPaymentMethodCount = [
    settings.cashPaymentsEnabled,
    settings.bankTransferPaymentsEnabled,
    settings.mtnMobileMoneyPaymentsEnabled,
    settings.airtelMoneyPaymentsEnabled,
  ].filter(Boolean).length;
  const paymentMethodDisabledReason = hasOpenSession
    ? "Close the cash session before changing payment methods."
    : undefined;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">
          Settings
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Customize appearance and control system-wide features.
        </p>
      </header>

      <Card>
        <CardHeader
          title="Appearance"
          description="Choose a light or dark color theme for the system."
        />
        <div
          aria-label="Color theme"
          className="flex flex-wrap gap-3"
          role="group"
        >
          <button
            type="button"
            aria-pressed={theme === "light"}
            onClick={() => setTheme("light")}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
              theme === "light"
                ? "border-amber-500 bg-amber-50 text-amber-900"
                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            <Sun className="h-4 w-4" />
            Light mode
          </button>
          <button
            type="button"
            aria-pressed={theme === "dark"}
            onClick={() => setTheme("dark")}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
              theme === "dark"
                ? "border-amber-500 bg-amber-950 text-amber-100"
                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            <Moon className="h-4 w-4" />
            Dark mode
          </button>
        </div>
        <p className="mt-4 text-xs text-gray-500">
          Your choice is saved in this browser and applies across the system.
        </p>
      </Card>

      <Card>
        <CardHeader
          title="Payment methods"
          description="These switches control payments in Point of Sale, Purchasing, and Expenses."
        />
        {hasOpenSession && (
          <p
            id="payment-methods-session-notice"
            role="status"
            className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900"
          >
            Payment methods can only be changed when no cash session is open.
          </p>
        )}
        <SettingSwitch
          setting="cashPaymentsEnabled"
          label="Cash"
          description="Allow cash payments. Cash activity continues to require an open cash session."
          enabled={settings.cashPaymentsEnabled}
          disabledReason={paymentMethodDisabledReason}
        />
        <SettingSwitch
          setting="bankTransferPaymentsEnabled"
          label="Bank Transfer"
          description="Allow payments to be recorded against the bank ledger account."
          enabled={settings.bankTransferPaymentsEnabled}
          disabledReason={paymentMethodDisabledReason}
        />
        <SettingSwitch
          setting="mtnMobileMoneyPaymentsEnabled"
          label="MTN Mobile Money"
          description="Allow payments to be recorded against the MTN Mobile Money ledger account."
          enabled={settings.mtnMobileMoneyPaymentsEnabled}
          disabledReason={paymentMethodDisabledReason}
        />
        <SettingSwitch
          setting="airtelMoneyPaymentsEnabled"
          label="Airtel Money"
          description="Allow payments to be recorded against the Airtel Money ledger account."
          enabled={settings.airtelMoneyPaymentsEnabled}
          disabledReason={paymentMethodDisabledReason}
        />
        {enabledPaymentMethodCount === 0 && (
          <p role="alert" className="mt-4 text-sm text-amber-800">
            All payment methods are disabled. Re-enable one to record sales,
            supplier payments, or expenses.
          </p>
        )}
      </Card>

      <Card>
        <CardHeader
          title="K.E. Monitor"
          description="Enable or disable the business assistant throughout the system."
        />
        <SettingSwitch
          setting="monitorEnabled"
          label="AI assistant"
          description="When disabled, the assistant button is hidden and assistant requests are rejected."
          enabled={settings.monitorEnabled}
        />
      </Card>
    </div>
  );
}
