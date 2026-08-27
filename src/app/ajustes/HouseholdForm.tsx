"use client";

import { useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { useSession } from "@/components/SessionProvider";
import { renameHousehold } from "@/lib/mutations";
import type { Household } from "@/lib/types";

export function HouseholdForm({ household }: { household: Household }) {
  const { refresh } = useSession();
  const [name, setName] = useState(household.name);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setSaved(false);

    const result = await renameHousehold(household.id, name);
    setPending(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    setSaved(true);
    await refresh();
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(household.invite_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="space-y-3">
        <div>
          <Label htmlFor="name">Nombre de la casa</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
            required
          />
        </div>
        <FieldError>{error}</FieldError>
        <Button type="submit" variant="secondary" size="sm" disabled={pending}>
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : saved ? (
            <>
              <Check className="h-4 w-4" /> Guardado
            </>
          ) : (
            "Guardar"
          )}
        </Button>
      </form>

      <div>
        <Label>Codigo de invitacion</Label>
        <div className="flex items-center gap-2">
          <code className="flex-1 rounded-xl border border-border bg-background px-3 py-2.5 font-mono text-sm">
            {household.invite_code}
          </code>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            onClick={copyCode}
            aria-label="Copiar codigo"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted">
          Pasaselo a tu roomie para que entre a esta casa.
        </p>
      </div>
    </div>
  );
}
