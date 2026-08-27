"use client";

import { Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { SettlementSummary } from "@/components/SettlementSummary";
import { useHousehold } from "@/components/SessionProvider";
import { CerrarForm } from "./CerrarForm";
import { fetchBalances, fetchExpenses } from "@/lib/queries";
import { useAsync } from "@/lib/useAsync";
import { currentPeriodLabel } from "@/lib/utils";

export default function CerrarPage() {
  return (
    <AuthGuard>
      <CerrarInner />
    </AuthGuard>
  );
}

function CerrarInner() {
  const ctx = useHousehold();
  const householdId = ctx.household.id;

  const balances = useAsync(() => fetchBalances(householdId), [householdId]);
  const openExpenses = useAsync(
    () => fetchExpenses(householdId, { onlyOpen: true }),
    [householdId],
  );

  const loading = balances.loading || openExpenses.loading;
  const rows = openExpenses.data ?? [];

  function reload() {
    balances.reload();
    openExpenses.reload();
  }

  return (
    <AppShell title="Cerrar el mes">
      {loading ? (
        <div className="flex justify-center py-10 text-muted">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted">
          No hay gastos abiertos. Ya esta todo liquidado.
        </p>
      ) : (
        <>
          <SettlementSummary
            members={ctx.members}
            balances={balances.data ?? []}
            expenses={rows}
          />
          <div className="mt-6">
            <CerrarForm
              householdId={householdId}
              defaultLabel={currentPeriodLabel()}
              onClosed={reload}
            />
          </div>
        </>
      )}
    </AppShell>
  );
}
