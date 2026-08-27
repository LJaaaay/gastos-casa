import Link from "next/link";
import { Card } from "@/components/ui/card";
import { PersonAvatar } from "@/components/PersonAvatar";
import { formatCents, toCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { OpenBalance, Profile } from "@/lib/types";

export function BalanceCard({
  balances,
  members,
  currentUserId,
}: {
  balances: OpenBalance[];
  members: Profile[];
  currentUserId: string;
}) {
  const mine = toCents(
    balances.find((b) => b.user_id === currentUserId)?.balance ?? 0,
  );
  const partner = members.find((m) => m.id !== currentUserId) ?? null;
  const even = mine === 0;
  const iAmCreditor = mine > 0;

  return (
    <Card
      className={cn(
        "overflow-hidden",
        even
          ? "border-border"
          : iAmCreditor
            ? "border-positive/40"
            : "border-negative/40",
      )}
    >
      <div className="p-5">
        <p className="text-sm text-muted">Saldo del periodo abierto</p>
        <p
          className={cn(
            "mt-1 text-4xl font-semibold tabular-nums",
            even ? "" : iAmCreditor ? "text-positive" : "text-negative",
          )}
        >
          {formatCents(Math.abs(mine))}
        </p>
        <p className="mt-2 text-base">
          {even
            ? "Estan a mano"
            : iAmCreditor
              ? `${partner?.display_name ?? "Tu roomie"} te debe`
              : `Le debes a ${partner?.display_name ?? "tu roomie"}`}
        </p>

        <div className="mt-4 space-y-2">
          {members.map((m) => {
            const row = balances.find((b) => b.user_id === m.id);
            return (
              <div key={m.id} className="flex items-center gap-3 text-sm">
                <PersonAvatar profile={m} size="sm" />
                <span className="flex-1 truncate">
                  {m.id === currentUserId ? "Yo" : m.display_name}
                </span>
                <span className="tabular-nums text-muted">
                  pago {formatCents(toCents(row?.total_paid ?? 0))} / le toca{" "}
                  {formatCents(toCents(row?.total_owed ?? 0))}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <Link
        href="/cerrar"
        className="block border-t border-border px-5 py-3 text-center text-sm font-medium text-primary"
      >
        Cerrar el mes
      </Link>
    </Card>
  );
}
