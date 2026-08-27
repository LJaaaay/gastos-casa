"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { useSession } from "@/components/SessionProvider";
import { updateOwnProfile } from "@/lib/mutations";
import { cn } from "@/lib/utils";
import type { Profile } from "@/lib/types";

const COLORS = ["#6366f1", "#e11d48", "#0ea5e9", "#16a34a", "#f59e0b", "#a855f7"];

export function ProfileForm({ profile }: { profile: Profile }) {
  const { refresh } = useSession();
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [color, setColor] = useState(profile.avatar_color ?? COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setSaved(false);

    const result = await updateOwnProfile(displayName, color);
    setPending(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    setSaved(true);
    await refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <Label htmlFor="display_name">Tu nombre</Label>
        <Input
          id="display_name"
          value={displayName}
          onChange={(e) => {
            setDisplayName(e.target.value);
            setSaved(false);
          }}
          required
        />
      </div>

      <div>
        <Label>Tu color</Label>
        <div className="flex gap-2">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setColor(c);
                setSaved(false);
              }}
              className={cn(
                "h-8 w-8 rounded-full border-2",
                color === c ? "border-foreground" : "border-transparent",
              )}
              style={{ backgroundColor: c }}
              aria-label={`Color ${c}`}
              aria-pressed={color === c}
            />
          ))}
        </div>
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
  );
}
