"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, X } from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { ExpenseForm } from "@/components/ExpenseForm";
import { useHousehold } from "@/components/SessionProvider";
import { fetchCategories, fetchExpense } from "@/lib/queries";
import { updateExpense, type ExpenseInput } from "@/lib/mutations";
import { useAsync } from "@/lib/useAsync";

export default function EditarGastoPage() {
  return (
    <AuthGuard>
      <Suspense fallback={null}>
        <EditarInner />
      </Suspense>
    </AuthGuard>
  );
}

function EditarInner() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const ctx = useHousehold();
  const householdId = ctx.household.id;

  const expense = useAsync(
    () => (id ? fetchExpense(id) : Promise.resolve(null)),
    [id],
  );
  const categories = useAsync(() => fetchCategories(householdId), [householdId]);

  async function onSubmit(input: ExpenseInput) {
    const { error } = await updateExpense(id, input);
    if (!error) router.push(`/historial/detalle?id=${id}`);
    return { error };
  }

  const loading = expense.loading || categories.loading;

  return (
    <div className="pt-safe mx-auto max-w-lg px-4 py-4">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-lg font-semibold">Editar gasto</h1>
        <Link
          href={id ? `/historial/detalle?id=${id}` : "/historial"}
          aria-label="Cerrar"
          className="text-muted"
        >
          <X className="h-5 w-5" />
        </Link>
      </header>

      {loading ? (
        <div className="flex justify-center py-10 text-muted">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : !expense.data ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted">
          Ese gasto ya no existe.
        </p>
      ) : (
        <>
          {expense.data.settlement_id ? (
            <p className="mb-4 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
              Este gasto ya esta liquidado. Editarlo no cambia el cierre
              anterior.
            </p>
          ) : null}

          <ExpenseForm
            householdId={householdId}
            members={ctx.members}
            categories={categories.data ?? []}
            currentUserId={ctx.userId}
            onSubmit={onSubmit}
            expense={expense.data}
            submitLabel="Guardar cambios"
          />
        </>
      )}
    </div>
  );
}
