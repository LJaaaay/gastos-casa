"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { ExpenseRow } from "@/components/ExpenseRow";
import { useHousehold } from "@/components/SessionProvider";
import { HistorialFilters } from "./HistorialFilters";
import {
  fetchCategories,
  fetchExpenseMonths,
  fetchExpenses,
} from "@/lib/queries";
import { useAsync } from "@/lib/useAsync";
import { formatCents, toCents } from "@/lib/money";
import { formatMonthLabel } from "@/lib/utils";
import type { ExpenseWithRelations } from "@/lib/types";

export default function HistorialPage() {
  return (
    <AuthGuard>
      <Suspense fallback={null}>
        <HistorialInner />
      </Suspense>
    </AuthGuard>
  );
}

function HistorialInner() {
  const ctx = useHousehold();
  const householdId = ctx.household.id;
  const params = useSearchParams();

  const mes = params.get("mes") ?? undefined;
  const categoria = params.get("categoria") ?? undefined;
  const persona = params.get("persona") ?? undefined;

  const expenses = useAsync(
    () =>
      fetchExpenses(householdId, {
        month: mes,
        categoryId: categoria,
        paidBy: persona,
      }),
    [householdId, mes, categoria, persona],
  );
  const categories = useAsync(() => fetchCategories(householdId), [householdId]);
  const months = useAsync(() => fetchExpenseMonths(householdId), [householdId]);

  const rows = expenses.data ?? [];
  const groups = new Map<string, ExpenseWithRelations[]>();
  for (const e of rows) {
    const key = e.spent_on.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  return (
    <AppShell title="Historial">
      <HistorialFilters
        months={months.data ?? []}
        categories={categories.data ?? []}
        members={ctx.members}
      />

      {expenses.loading ? (
        <div className="flex justify-center py-10 text-muted">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted">
          Nada con esos filtros.
        </p>
      ) : (
        <div className="space-y-6">
          {[...groups.entries()].map(([month, monthRows]) => {
            const total = monthRows.reduce(
              (acc, e) => acc + toCents(e.amount),
              0,
            );
            return (
              <section key={month}>
                <div className="mb-2 flex items-center justify-between px-1">
                  <h2 className="text-sm font-medium uppercase tracking-wide text-muted">
                    {formatMonthLabel(month)}
                  </h2>
                  <span className="text-sm tabular-nums text-muted">
                    {formatCents(total)}
                  </span>
                </div>
                <div className="overflow-hidden rounded-2xl border border-border bg-surface">
                  {monthRows.map((e) => (
                    <ExpenseRow key={e.id} expense={e} members={ctx.members} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
