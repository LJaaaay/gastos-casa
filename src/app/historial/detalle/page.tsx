"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Pencil } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { Card, CardBody, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/components/CategoryIcon";
import { PersonAvatar } from "@/components/PersonAvatar";
import { useHousehold } from "@/components/SessionProvider";
import { DeleteExpenseButton } from "./DeleteExpenseButton";
import {
  fetchExpense,
  fetchExpenseAudit,
  fetchReceiptUrl,
} from "@/lib/queries";
import { useAsync } from "@/lib/useAsync";
import { formatCents, toCents } from "@/lib/money";
import { formatDateTime, formatLongDate } from "@/lib/utils";

const ACTION_LABEL = {
  create: "Creado",
  update: "Editado",
  delete: "Borrado",
} as const;

export default function ExpenseDetailPage() {
  return (
    <AuthGuard>
      <Suspense fallback={null}>
        <DetalleInner />
      </Suspense>
    </AuthGuard>
  );
}

function DetalleInner() {
  const ctx = useHousehold();
  const params = useSearchParams();
  const id = params.get("id") ?? "";

  const expense = useAsync(() => (id ? fetchExpense(id) : Promise.resolve(null)), [id]);
  const audit = useAsync(
    () => (id ? fetchExpenseAudit(id) : Promise.resolve([])),
    [id],
  );
  const receiptPath = expense.data?.receipt_url ?? null;
  const receipt = useAsync(
    () => (receiptPath ? fetchReceiptUrl(receiptPath) : Promise.resolve(null)),
    [receiptPath],
  );

  const back = (
    <Link href="/historial" className="text-muted" aria-label="Volver">
      <ArrowLeft className="h-5 w-5" />
    </Link>
  );

  if (expense.loading) {
    return (
      <AppShell title="Detalle" action={back}>
        <div className="flex justify-center py-10 text-muted">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      </AppShell>
    );
  }

  const data = expense.data;
  if (!data) {
    return (
      <AppShell title="Detalle" action={back}>
        <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted">
          Ese gasto ya no existe.
        </p>
      </AppShell>
    );
  }

  const payer = ctx.members.find((m) => m.id === data.paid_by);

  return (
    <AppShell title="Detalle" action={back}>
      <Card>
        <CardBody>
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-background text-muted">
              <CategoryIcon name={data.category?.icon} className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold">{data.description}</p>
              <p className="text-sm text-muted">
                {data.category?.name ?? "Sin categoria"} -{" "}
                {formatLongDate(data.spent_on)}
              </p>
            </div>
            <p className="text-xl font-semibold tabular-nums">
              {formatCents(toCents(data.amount))}
            </p>
          </div>

          <div className="mt-4 flex items-center gap-2 text-sm">
            {payer ? <PersonAvatar profile={payer} size="sm" /> : null}
            <span>Pago {payer?.display_name ?? "?"}</span>
            {data.quantity ? (
              <span className="text-muted">- {data.quantity} u</span>
            ) : null}
            {data.settlement_id ? (
              <span className="ml-auto rounded-full bg-background px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted">
                liquidado
              </span>
            ) : null}
          </div>
        </CardBody>
      </Card>

      <Card className="mt-4">
        <CardBody className="space-y-2">
          <CardTitle>Reparto</CardTitle>
          {data.shares.map((s) => {
            const person = ctx.members.find((m) => m.id === s.user_id);
            return (
              <div key={s.user_id} className="flex items-center gap-3 text-sm">
                {person ? <PersonAvatar profile={person} size="sm" /> : null}
                <span className="flex-1 truncate">
                  {person?.display_name ?? "Ex-miembro"}
                </span>
                <span className="tabular-nums">
                  {formatCents(toCents(s.amount))}
                </span>
              </div>
            );
          })}
        </CardBody>
      </Card>

      {receipt.data ? (
        <Card className="mt-4">
          <CardBody>
            <CardTitle>Recibo</CardTitle>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={receipt.data}
              alt="Recibo"
              className="mt-2 w-full rounded-xl border border-border"
            />
          </CardBody>
        </Card>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link href={`/historial/editar?id=${data.id}`}>
          <Button variant="secondary" className="w-full">
            <Pencil className="h-4 w-4" />
            Editar
          </Button>
        </Link>
        <DeleteExpenseButton expenseId={data.id} />
      </div>

      <Card className="mt-4">
        <CardBody className="space-y-2">
          <CardTitle>Log de cambios</CardTitle>
          {(audit.data ?? []).length === 0 ? (
            <p className="text-sm text-muted">Sin registros.</p>
          ) : (
            (audit.data ?? []).map((entry) => {
              const actor = ctx.members.find((m) => m.id === entry.actor);
              return (
                <div key={entry.id} className="text-sm">
                  <span className="font-medium">
                    {ACTION_LABEL[entry.action]}
                  </span>{" "}
                  <span className="text-muted">
                    por {actor?.display_name ?? "alguien"} -{" "}
                    {formatDateTime(entry.at)}
                  </span>
                  {entry.action === "update" &&
                  entry.before &&
                  entry.after &&
                  String(entry.before.amount) !== String(entry.after.amount) ? (
                    <span className="block text-xs text-muted">
                      {formatCents(toCents(String(entry.before.amount)))} -{" "}
                      {formatCents(toCents(String(entry.after.amount)))}
                    </span>
                  ) : null}
                </div>
              );
            })
          )}
        </CardBody>
      </Card>
    </AppShell>
  );
}
