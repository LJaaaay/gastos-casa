"use client";

import { Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { RecurringStatusList } from "@/components/RecurringStatusList";
import { useHousehold } from "@/components/SessionProvider";
import { fetchCategories, fetchRecurringStatus } from "@/lib/queries";
import { useAsync } from "@/lib/useAsync";

export default function FijosPage() {
  return (
    <AuthGuard>
      <FijosInner />
    </AuthGuard>
  );
}

function FijosInner() {
  const ctx = useHousehold();
  const householdId = ctx.household.id;

  const categories = useAsync(() => fetchCategories(householdId), [householdId]);
  const status = useAsync(
    () => fetchRecurringStatus(householdId),
    [householdId],
  );

  return (
    <AppShell title="Cuentas fijas">
      <p className="mb-4 text-sm text-muted">
        Quien pago la ultima vez y hace cuanto. El triangulo aparece cuando
        pasan mas de 35 dias sin registro.
      </p>

      {categories.loading || status.loading ? (
        <div className="flex justify-center py-10 text-muted">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : (
        <RecurringStatusList
          categories={categories.data ?? []}
          status={status.data ?? []}
          members={ctx.members}
        />
      )}
    </AppShell>
  );
}
