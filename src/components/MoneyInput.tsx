"use client";

import { useState } from "react";
import { parseInputToCents, centsToNumeric } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * Input de dinheiro em centavos. O estado externo e sempre inteiro;
 * o texto do input e so aparencia. Zero float no caminho.
 */
export function MoneyInput({
  value,
  onChange,
  autoFocus,
  id,
  className,
  size = "lg",
}: {
  value: number;
  onChange: (cents: number) => void;
  autoFocus?: boolean;
  id?: string;
  className?: string;
  size?: "lg" | "md";
}) {
  const [text, setText] = useState(value ? centsToNumeric(value) : "");

  return (
    <div className={cn("relative", className)}>
      <span
        className={cn(
          "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted",
          size === "lg" ? "text-2xl" : "text-base",
        )}
      >
        $
      </span>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoFocus={autoFocus}
        value={text}
        placeholder="0.00"
        onChange={(e) => {
          const raw = e.target.value.replace(/[^\d.]/g, "");
          setText(raw);
          onChange(parseInputToCents(raw));
        }}
        onBlur={() => setText(value ? centsToNumeric(value) : "")}
        className={cn(
          "w-full rounded-xl border border-border bg-surface pl-8 pr-3 tabular-nums outline-none",
          "focus:border-primary focus:ring-2 focus:ring-primary/20",
          size === "lg" ? "h-16 text-3xl font-semibold" : "h-11 text-base",
        )}
      />
    </div>
  );
}
