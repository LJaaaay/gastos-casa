import { Card, CardBody, CardTitle } from "@/components/ui/card";
import { CategoryIcon } from "@/components/CategoryIcon";
import { PersonAvatar } from "@/components/PersonAvatar";
import { formatCents, toCents } from "@/lib/money";
import type { ExpenseWithRelations, OpenBalance, Profile } from "@/lib/types";

export function SettlementSummary({
  members,
  balances,
  expenses,
}: {
  members: Profile[];
  balances: OpenBalance[];
  expenses: ExpenseWithRelations[];
}) {
  const total = expenses.reduce((acc, e) => acc + toCents(e.amount), 0);

  const byCategory = new Map<string, { name: string; icon: string | null; cents: number }>();
  for (const e of expenses) {
    const key = e.category?.id ?? "sin";
    const entry = byCategory.get(key) ?? {
      name: e.category?.name ?? "Sin categoria",
      icon: e.category?.icon ?? null,
      cents: 0,
    };
    entry.cents += toCents(e.amount);
    byCategory.set(key, entry);
  }
  const categories = [...byCategory.values()].sort((a, b) => b.cents - a.cents);

  const debtor = balances.reduce(
    (min, b) => (toCents(b.balance) < toCents(min.balance) ? b : min),
    balances[0],
  );
  const creditor = balances.reduce(
    (max, b) => (toCents(b.balance) > toCents(max.balance) ? b : max),
    balances[0],
  );
  const diff = creditor ? Math.abs(toCents(creditor.balance)) : 0;
  const debtorName = members.find((m) => m.id === debtor?.user_id)?.display_name;
  const creditorName = members.find((m) => m.id === creditor?.user_id)?.display_name;

  return (
    <div className="space-y-4">
      <Card>
        <CardBody>
          <CardTitle>Total del periodo</CardTitle>
          <p className="mt-1 text-3xl font-semibold tabular-nums">
            {formatCents(total)}
          </p>
          <p className="mt-1 text-sm text-muted">
            {expenses.length} gasto{expenses.length === 1 ? "" : "s"} abierto
            {expenses.length === 1 ? "" : "s"}
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-3">
          <CardTitle>Quien puso que</CardTitle>
          {members.map((m) => {
            const row = balances.find((b) => b.user_id === m.id);
            return (
              <div key={m.id} className="flex items-center gap-3 text-sm">
                <PersonAvatar profile={m} size="sm" />
                <span className="flex-1 truncate">{m.display_name}</span>
                <span className="tabular-nums text-muted">
                  pago {formatCents(toCents(row?.total_paid ?? 0))}
                </span>
                <span className="tabular-nums text-muted">
                  le toca {formatCents(toCents(row?.total_owed ?? 0))}
                </span>
              </div>
            );
          })}
          <p className="border-t border-border pt-3 text-base font-medium">
            {diff === 0
              ? "Estan a mano, no hay nada que pagar."
              : `${debtorName} le debe ${formatCents(diff)} a ${creditorName}`}
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-2">
          <CardTitle>Por categoria</CardTitle>
          {categories.map((c) => (
            <div key={c.name} className="flex items-center gap-3 text-sm">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-background text-muted">
                <CategoryIcon name={c.icon} className="h-3.5 w-3.5" />
              </span>
              <span className="flex-1 truncate">{c.name}</span>
              <span className="tabular-nums">{formatCents(c.cents)}</span>
            </div>
          ))}
        </CardBody>
      </Card>
    </div>
  );
}
