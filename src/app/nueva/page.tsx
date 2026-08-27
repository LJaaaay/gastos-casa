"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, X } from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { ExpenseForm } from "@/components/ExpenseForm";
import { useHousehold } from "@/components/SessionProvider";
import { fetchCategories } from "@/lib/queries";
import { createExpense, type ExpenseInput } from "@/lib/mutations";
import { useAsync } from "@/lib/useAsync";

export default function NuevaPage() {
  return (
    <AuthGuard>
      <Suspense fallback={null}>
        <NuevaInner />
      </Suspense>
    </AuthGuard>
  );
}

function NuevaInner() {
  const router = useRouter();
  const params = useSearchParams();
  const ctx = useHousehold();
  const householdId = ctx.household.id;

  const categories = useAsync(
    () => fetchCategories(householdId),
    [householdId],
  );

  async function onSubmit(input: ExpenseInput) {
    const { error } = await createExpense(input);
    if (!error) router.push("/");
    return { error };
  }

  return (
    <div className="pt-safe mx-auto max-w-lg px-4 py-4">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-lg font-semibold">Nuevo gasto</h1>
        <Link href="/" aria-label="Cerrar" className="text-muted">
          <X className="h-5 w-5" />
        </Link>
      </header>

      {categories.loading ? (
        <div className="flex justify-center py-10 text-muted">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : (
        <ExpenseForm
          householdId={householdId}
          members={ctx.members}
          categories={categories.data ?? []}
          currentUserId={ctx.userId}
          onSubmit={onSubmit}
          defaultCategoryId={params.get("categoria")}
        />
      )}
    </div>
  );
}
