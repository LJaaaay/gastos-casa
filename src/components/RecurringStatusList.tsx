import Link from "next/link";
import { AlertTriangle, Plus } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { formatCents, toCents } from "@/lib/money";
import { daysSince, formatShortDate } from "@/lib/utils";
import type { Category, Profile, RecurringStatus } from "@/lib/types";

const ALERT_DAYS = 35;

export function RecurringStatusList({
  categories,
  status,
  members,
}: {
  categories: Category[];
  status: RecurringStatus[];
  members: Profile[];
}) {
  const recurring = categories.filter((c) => c.is_recurring);

  if (recurring.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-sm text-muted">
        No hay cuentas fijas. Marca una categoria como recurrente en Ajustes.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
      {recurring.map((c) => {
        const last = status.find((s) => s.category_id === c.id);
        const payer = last
          ? members.find((m) => m.id === last.last_paid_by)
          : null;
        const days = last ? daysSince(last.last_paid_on) : null;
        const late = days === null || days > ALERT_DAYS;

        return (
          <li key={c.id} className="flex items-center gap-3 px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-muted">
              <CategoryIcon name={c.icon} />
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 font-medium">
                {c.name}
                {late ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-warning" aria-label="atrasado" />
                ) : null}
              </span>
              <span className="mt-0.5 block text-xs text-muted">
                {last
                  ? `Ultimo pago: ${payer?.display_name ?? "?"}, ${formatShortDate(
                      last.last_paid_on,
                    )}, ${formatCents(toCents(last.last_amount))}`
                  : "Sin registro todavia"}
              </span>
            </span>

            <Link
              href={`/nueva?categoria=${c.id}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
              aria-label={`Registrar ${c.name}`}
            >
              <Plus className="h-4 w-4" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
