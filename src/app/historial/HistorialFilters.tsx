"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { formatMonthLabel } from "@/lib/utils";
import type { Category, Profile } from "@/lib/types";

const selectClass =
  "h-10 rounded-xl border border-border bg-surface px-3 text-sm outline-none focus:border-primary";

export function HistorialFilters({
  months,
  categories,
  members,
}: {
  months: string[];
  categories: Category[];
  members: Profile[];
}) {
  const router = useRouter();
  const params = useSearchParams();

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.push(`/historial?${next.toString()}`);
  }

  return (
    <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
      <select
        className={selectClass}
        value={params.get("mes") ?? ""}
        onChange={(e) => setParam("mes", e.target.value)}
        aria-label="Mes"
      >
        <option value="">Todos los meses</option>
        {months.map((m) => (
          <option key={m} value={m}>
            {formatMonthLabel(m)}
          </option>
        ))}
      </select>

      <select
        className={selectClass}
        value={params.get("categoria") ?? ""}
        onChange={(e) => setParam("categoria", e.target.value)}
        aria-label="Categoria"
      >
        <option value="">Todas las categorias</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      <select
        className={selectClass}
        value={params.get("persona") ?? ""}
        onChange={(e) => setParam("persona", e.target.value)}
        aria-label="Persona"
      >
        <option value="">Los dos</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.display_name}
          </option>
        ))}
      </select>
    </div>
  );
}
