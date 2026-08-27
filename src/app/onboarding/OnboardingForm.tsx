"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { useSession } from "@/components/SessionProvider";
import {
  createHousehold,
  joinHousehold,
  updateOwnProfile,
} from "@/lib/mutations";
import { cn } from "@/lib/utils";

const COLORS = [
  "#6366f1",
  "#e11d48",
  "#0ea5e9",
  "#16a34a",
  "#f59e0b",
  "#a855f7",
];

export function OnboardingForm({ defaultName }: { defaultName: string }) {
  const router = useRouter();
  const { refresh } = useSession();

  const [mode, setMode] = useState<"create" | "join">("create");
  const [displayName, setDisplayName] = useState(defaultName);
  const [color, setColor] = useState(COLORS[0]);
  const [houseName, setHouseName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const isCreate = mode === "create";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const profile = await updateOwnProfile(displayName, color);
    if (profile.error) {
      setError(profile.error);
      setPending(false);
      return;
    }

    const result = isCreate
      ? await createHousehold(houseName)
      : await joinHousehold(code);

    if (result.error) {
      setError(result.error);
      setPending(false);
      return;
    }

    await refresh();
    router.replace("/");
  }

  return (
    <div className="space-y-6">
      <div className="flex rounded-xl border border-border bg-surface p-1">
        <TabButton
          active={isCreate}
          onClick={() => setMode("create")}
          label="Crear casa"
        />
        <TabButton
          active={!isCreate}
          onClick={() => setMode("join")}
          label="Tengo un codigo"
        />
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <Label htmlFor="display_name">Tu nombre</Label>
          <Input
            id="display_name"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Leo"
          />
        </div>

        <div>
          <Label>Tu color</Label>
          <div className="flex gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={cn(
                  "h-9 w-9 rounded-full border-2",
                  color === c ? "border-foreground" : "border-transparent",
                )}
                style={{ backgroundColor: c }}
                aria-label={`Color ${c}`}
                aria-pressed={color === c}
              />
            ))}
          </div>
        </div>

        {isCreate ? (
          <div>
            <Label htmlFor="name">Nombre de la casa</Label>
            <Input
              id="name"
              required
              value={houseName}
              onChange={(e) => setHouseName(e.target.value)}
              placeholder="Casa Roma 42"
            />
          </div>
        ) : (
          <div>
            <Label htmlFor="invite_code">Codigo de invitacion</Label>
            <Input
              id="invite_code"
              required
              autoCapitalize="none"
              spellCheck={false}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="a1b2c3d4e5f6"
            />
          </div>
        )}

        <FieldError>{error}</FieldError>

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : isCreate ? (
            "Crear la casa"
          ) : (
            "Entrar a la casa"
          )}
        </Button>
      </form>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex-1 rounded-lg py-2 text-sm font-medium",
        active ? "bg-primary text-primary-foreground" : "text-muted",
      )}
      aria-pressed={active}
    >
      {label}
    </button>
  );
}
