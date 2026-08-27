"use client";

import { PersonAvatar } from "@/components/PersonAvatar";
import { MoneyInput } from "@/components/MoneyInput";
import { formatCents, percentOf, splitEvenCents, sumCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { Profile } from "@/lib/types";

export type SplitMap = Record<string, number>;

/**
 * Ajuste do rateio. Invariante: a soma sempre bate com o total.
 * Ao editar uma pessoa, o residual cai no ultimo dos outros membros.
 */
export function SplitEditor({
  members,
  totalCents,
  value,
  onChange,
}: {
  members: Profile[];
  totalCents: number;
  value: SplitMap;
  onChange: (next: SplitMap) => void;
}) {
  const ids = members.map((m) => m.id);
  const sum = sumCents(ids.map((id) => value[id] ?? 0));
  const balanced = sum === totalCents;

  function setFor(userId: string, cents: number) {
    const clamped = Math.max(0, Math.min(cents, totalCents));
    const others = ids.filter((id) => id !== userId);
    const next: SplitMap = { ...value, [userId]: clamped };

    if (others.length === 0) return onChange({ [userId]: totalCents });

    // Mantem os intermediarios e joga o residual no ultimo.
    const fixed = others.slice(0, -1);
    const last = others[others.length - 1];
    const fixedSum = sumCents(fixed.map((id) => next[id] ?? 0));
    next[last] = Math.max(0, totalCents - clamped - fixedSum);
    onChange(next);
  }

  function applyPreset(percents: number[]) {
    const next: SplitMap = {};
    let assigned = 0;
    ids.forEach((id, i) => {
      if (i === ids.length - 1) {
        next[id] = totalCents - assigned;
      } else {
        const cents = Math.round((totalCents * percents[i]) / 100);
        next[id] = cents;
        assigned += cents;
      }
    });
    onChange(next);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <PresetButton label="50/50" onClick={() => onChange(splitEvenCents(totalCents, ids))} />
        {members.map((m, i) => (
          <PresetButton
            key={`solo-${m.id}`}
            label={`100% ${m.display_name}`}
            onClick={() =>
              applyPreset(ids.map((_, j) => (j === i ? 100 : 0)))
            }
          />
        ))}
        {ids.length === 2 ? (
          <>
            <PresetButton label="70/30" onClick={() => applyPreset([70, 30])} />
            <PresetButton label="30/70" onClick={() => applyPreset([30, 70])} />
          </>
        ) : null}
      </div>

      <div className="space-y-2">
        {members.map((m) => (
          <div key={m.id} className="flex items-center gap-3">
            <PersonAvatar profile={m} size="sm" />
            <span className="w-24 truncate text-sm">{m.display_name}</span>
            <span className="w-10 text-right text-xs tabular-nums text-muted">
              {percentOf(value[m.id] ?? 0, totalCents)}%
            </span>
            <MoneyInput
              size="md"
              className="flex-1"
              value={value[m.id] ?? 0}
              onChange={(cents) => setFor(m.id, cents)}
            />
          </div>
        ))}
      </div>

      <p
        className={cn(
          "text-sm tabular-nums",
          balanced ? "text-muted" : "text-negative",
        )}
      >
        {balanced
          ? `Reparto: ${formatCents(sum)} de ${formatCents(totalCents)}`
          : `Faltan ${formatCents(totalCents - sum)} por repartir`}
      </p>
    </div>
  );
}

function PresetButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-border bg-surface px-3 py-1.5 text-xs"
    >
      {label}
    </button>
  );
}
