"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { CategoryIcon, ICON_NAMES } from "@/components/CategoryIcon";
import { deleteCategory, saveCategory } from "@/lib/mutations";
import type { Category } from "@/lib/types";

export function CategoryManager({
  householdId,
  categories,
  onChanged,
}: {
  householdId: string;
  categories: Category[];
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState<Category | null>(null);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function onDelete(id: string) {
    setBusyId(id);
    const { error } = await deleteCategory(id);
    setBusyId(null);
    if (error) alert(error);
    else onChanged();
  }

  return (
    <div className="space-y-3">
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
        {categories.map((c) => (
          <li key={c.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
            <CategoryIcon name={c.icon} />
            <button
              type="button"
              className="flex-1 text-left"
              onClick={() => {
                setAdding(false);
                setEditing(editing?.id === c.id ? null : c);
              }}
            >
              {c.name}
              {c.is_recurring ? (
                <span className="ml-2 text-xs text-muted">fija</span>
              ) : null}
              {c.tracks_qty ? (
                <span className="ml-2 text-xs text-muted">cantidad</span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => onDelete(c.id)}
              aria-label={`Borrar ${c.name}`}
              className="text-muted"
              disabled={busyId === c.id}
            >
              {busyId === c.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </button>
          </li>
        ))}
      </ul>

      {editing ? (
        <CategoryForm
          key={editing.id}
          householdId={householdId}
          category={editing}
          onDone={() => setEditing(null)}
          onSaved={onChanged}
        />
      ) : adding ? (
        <CategoryForm
          key="new"
          householdId={householdId}
          onDone={() => setAdding(false)}
          onSaved={onChanged}
        />
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            setEditing(null);
            setAdding(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Nueva categoria
        </Button>
      )}
    </div>
  );
}

function CategoryForm({
  householdId,
  category,
  onDone,
  onSaved,
}: {
  householdId: string;
  category?: Category;
  onDone: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [icon, setIcon] = useState(category?.icon ?? "package");
  const [isRecurring, setIsRecurring] = useState(category?.is_recurring ?? false);
  const [tracksQty, setTracksQty] = useState(category?.tracks_qty ?? false);
  const [sortOrder, setSortOrder] = useState(String(category?.sort_order ?? 50));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const result = await saveCategory({
      id: category?.id,
      householdId,
      name,
      icon,
      isRecurring,
      tracksQty,
      sortOrder: Number(sortOrder) || 50,
    });
    setPending(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    onSaved();
    onDone();
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3 rounded-xl border border-border bg-background p-3"
    >
      <div>
        <Label htmlFor="cat-name">Nombre</Label>
        <Input
          id="cat-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>

      <div>
        <Label>Icono</Label>
        <div className="flex flex-wrap gap-2">
          {ICON_NAMES.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setIcon(n)}
              className={
                "flex h-9 w-9 items-center justify-center rounded-lg border " +
                (icon === n ? "border-primary bg-primary/10" : "border-border")
              }
              aria-label={n}
              aria-pressed={icon === n}
            >
              <CategoryIcon name={n} />
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={isRecurring}
            onChange={(e) => setIsRecurring(e.target.checked)}
          />
          Cuenta fija
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={tracksQty}
            onChange={(e) => setTracksQty(e.target.checked)}
          />
          Lleva cantidad
        </label>
      </div>

      <div>
        <Label htmlFor="cat-order">Orden</Label>
        <Input
          id="cat-order"
          type="number"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
        />
      </div>

      <FieldError>{error}</FieldError>

      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          Cerrar
        </Button>
      </div>
    </form>
  );
}
