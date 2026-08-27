"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { closePeriod } from "@/lib/mutations";

export function CerrarForm({
  householdId,
  defaultLabel,
  onClosed,
}: {
  householdId: string;
  defaultLabel: string;
  onClosed: () => void;
}) {
  const router = useRouter();
  const [label, setLabel] = useState(defaultLabel);
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const result = await closePeriod(householdId, label, notes);
    if (result.error) {
      setError(result.error);
      setPending(false);
      return;
    }

    onClosed();
    router.push("/?cerrado=1");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <Label htmlFor="period_label">Periodo</Label>
        <Input
          id="period_label"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          required
        />
      </div>

      <div>
        <Label htmlFor="notes">Notas (opcional)</Label>
        <Input
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Pagado por transferencia"
        />
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        <span>
          Entiendo que la app solo registra el cierre. El pago se hace por fuera
          (transferencia o efectivo).
        </span>
      </label>

      <FieldError>{error}</FieldError>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={pending || !confirmed}
      >
        {pending ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          "Cerrar el periodo"
        )}
      </Button>
    </form>
  );
}
