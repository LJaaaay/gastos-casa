import Link from "next/link";
import { CategoryIcon } from "@/components/CategoryIcon";
import { PersonAvatar } from "@/components/PersonAvatar";
import { formatCents, toCents } from "@/lib/money";
import { formatShortDate } from "@/lib/utils";
import type { ExpenseWithRelations, Profile } from "@/lib/types";

export function ExpenseRow({
  expense,
  members,
}: {
  expense: ExpenseWithRelations;
  members: Profile[];
}) {
  const payer = members.find((m) => m.id === expense.paid_by);

  return (
    <Link
      href={`/historial/detalle?id=${expense.id}`}
      className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-muted">
        <CategoryIcon name={expense.category?.icon} />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-medium">{expense.description}</span>
          {expense.settlement_id ? (
            <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted">
              liquidado
            </span>
          ) : null}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
          {formatShortDate(expense.spent_on)}
          {expense.category ? ` - ${expense.category.name}` : ""}
          {expense.quantity ? ` - ${expense.quantity} u` : ""}
        </span>
      </span>

      <span className="flex shrink-0 items-center gap-2">
        <span className="tabular-nums font-medium">
          {formatCents(toCents(expense.amount))}
        </span>
        {payer ? <PersonAvatar profile={payer} size="sm" /> : null}
      </span>
    </Link>
  );
}
