"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteExpense } from "@/lib/mutations";

export function DeleteExpenseButton({ expenseId }: { expenseId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function onClick() {
    if (!confirm("Borrar este gasto? Queda registrado en el log.")) return;
    setPending(true);
    const { error } = await deleteExpense(expenseId);
    if (error) {
      alert(error);
      setPending(false);
      return;
    }
    router.push("/historial");
  }

  return (
    <Button
      type="button"
      variant="danger"
      className="w-full"
      onClick={onClick}
      disabled={pending}
    >
      {pending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <>
          <Trash2 className="h-4 w-4" />
          Borrar
        </>
      )}
    </Button>
  );
}
