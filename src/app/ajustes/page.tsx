"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { Card, CardBody, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PersonAvatar } from "@/components/PersonAvatar";
import { useHousehold, useSession } from "@/components/SessionProvider";
import { ProfileForm } from "./ProfileForm";
import { HouseholdForm } from "./HouseholdForm";
import { CategoryManager } from "./CategoryManager";
import { fetchCategories, fetchSettlements } from "@/lib/queries";
import { reopenPeriod, signOut } from "@/lib/mutations";
import { useAsync } from "@/lib/useAsync";
import { formatCents, toCents } from "@/lib/money";
import { formatDateTime, formatMonthLabel } from "@/lib/utils";

export default function AjustesPage() {
  return (
    <AuthGuard>
      <AjustesInner />
    </AuthGuard>
  );
}

function AjustesInner() {
  const ctx = useHousehold();
  const { refresh } = useSession();
  const router = useRouter();
  const householdId = ctx.household.id;

  const categories = useAsync(() => fetchCategories(householdId), [householdId]);
  const settlements = useAsync(
    () => fetchSettlements(householdId),
    [householdId],
  );
  const [reopening, setReopening] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  async function onReopen(id: string) {
    if (!confirm("Reabrir este cierre? Los gastos vuelven al periodo abierto."))
      return;
    setReopening(id);
    const { error } = await reopenPeriod(id);
    setReopening(null);
    if (error) alert(error);
    else settlements.reload();
  }

  async function onSignOut() {
    setSigningOut(true);
    await signOut();
    await refresh();
    router.replace("/login");
  }

  return (
    <AppShell title="Ajustes">
      <div className="space-y-4">
        <Card>
          <CardBody className="space-y-4">
            <CardTitle>Tu perfil</CardTitle>
            <ProfileForm profile={ctx.me} />
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-4">
            <CardTitle>La casa</CardTitle>
            <HouseholdForm household={ctx.household} />
            <div>
              <p className="mb-2 text-sm text-muted">Miembros</p>
              <ul className="space-y-2">
                {ctx.members.map((m) => (
                  <li key={m.id} className="flex items-center gap-2 text-sm">
                    <PersonAvatar profile={m} size="sm" />
                    {m.display_name}
                    {m.id === ctx.userId ? (
                      <span className="text-xs text-muted">(tu)</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-4">
            <CardTitle>Categorias</CardTitle>
            {categories.loading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted" />
            ) : (
              <CategoryManager
                householdId={householdId}
                categories={categories.data ?? []}
                onChanged={categories.reload}
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-3">
            <CardTitle>Cierres anteriores</CardTitle>
            {settlements.loading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted" />
            ) : (settlements.data ?? []).length === 0 ? (
              <p className="text-sm text-muted">
                Todavia no cerraron ningun mes.
              </p>
            ) : (
              (settlements.data ?? []).map((s) => {
                const from = ctx.members.find((m) => m.id === s.from_user);
                const to = ctx.members.find((m) => m.id === s.to_user);
                return (
                  <div
                    key={s.id}
                    className="flex items-center gap-3 border-b border-border pb-3 text-sm last:border-b-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {formatMonthLabel(s.period_label)}
                      </p>
                      <p className="text-xs text-muted">
                        {toCents(s.amount) === 0
                          ? "Sin diferencia"
                          : `${from?.display_name ?? "?"} pago ${formatCents(
                              toCents(s.amount),
                            )} a ${to?.display_name ?? "?"}`}
                        {" - "}
                        {formatDateTime(s.closed_at)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onReopen(s.id)}
                      disabled={reopening === s.id}
                      aria-label="Reabrir"
                    >
                      {reopening === s.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <RotateCcw className="h-4 w-4" />
                          Reabrir
                        </>
                      )}
                    </Button>
                  </div>
                );
              })
            )}
          </CardBody>
        </Card>

        <Button
          type="button"
          variant="secondary"
          className="w-full"
          onClick={onSignOut}
          disabled={signingOut}
        >
          {signingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <LogOut className="h-4 w-4" />
              Cerrar sesion
            </>
          )}
        </Button>
      </div>
    </AppShell>
  );
}
