"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Plus, CheckCircle2, Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { BalanceCard } from "@/components/BalanceCard";
import { ExpenseRow } from "@/components/ExpenseRow";
import { useHousehold } from "@/components/SessionProvider";
import { fetchBalances, fetchExpenses } from "@/lib/queries";
import { useAsync } from "@/lib/useAsync";

export default function HomePage() {
  return (
    <AuthGuard>
      <HomeInner />
    </AuthGuard>
  );
}

function HomeInner() {
  const ctx = useHousehold();
  const householdId = ctx.household.id;

  const balances = useAsync(() => fetchBalances(householdId), [householdId]);
  const expenses = useAsync(
    () => fetchExpenses(householdId, { limit: 10 }),
    [householdId],
  );

  const loading = balances.loading || expenses.loading;

  return (
    <AppShell title={ctx.household.name}>
      <Suspense fallback={null}>
        <ClosedBanner />
      </Suspense>

      {loading ? (
        <div className="flex justify-center py-10 text-muted">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : (
        <>
          <BalanceCard
            balances={balances.data ?? []}
            members={ctx.members}
            currentUserId={ctx.userId}
          />

          <section className="mt-6">
            <div className="mb-2 flex items-center justify-between px-1">
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted">
                Ultimos movimientos
              </h2>
              <Link href="/historial" className="text-sm text-primary">
                Ver todo
              </Link>
            </div>

            {(expenses.data ?? []).length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted">
                Todavia no hay gastos. Registra el primero con el boton +.
              </p>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-border bg-surface">
                {(expenses.data ?? []).map((e) => (
                  <ExpenseRow key={e.id} expense={e} members={ctx.members} />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <Link
        href="/nueva"
        aria-label="Nuevo gasto"
        className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-[max(1rem,calc(50vw-14rem))] z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg"
      >
        <Plus className="h-6 w-6" />
      </Link>
    </AppShell>
  );
}

function ClosedBanner() {
  const params = useSearchParams();
  if (!params.get("cerrado")) return null;
  return (
    <div className="mb-4 flex items-center gap-2 rounded-xl border border-positive/40 bg-positive/10 px-4 py-3 text-sm">
      <CheckCircle2 className="h-4 w-4 text-positive" />
      Periodo cerrado. Acuerdense de pagarse de verdad.
    </div>
  );
}
