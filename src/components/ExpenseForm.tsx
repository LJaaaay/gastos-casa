"use client";

import { useMemo, useState } from "react";
import { Camera, ChevronDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { CategoryChips } from "@/components/CategoryChips";
import { MoneyInput } from "@/components/MoneyInput";
import { PersonAvatar } from "@/components/PersonAvatar";
import { SplitEditor, type SplitMap } from "@/components/SplitEditor";
import { uploadReceipt, type ExpenseInput } from "@/lib/mutations";
import { formatCents, splitEvenCents, toCents } from "@/lib/money";
import { cn, todayInMexico } from "@/lib/utils";
import type { Category, ExpenseWithRelations, Profile } from "@/lib/types";

type Props = {
  householdId: string;
  members: Profile[];
  categories: Category[];
  currentUserId: string;
  onSubmit: (input: ExpenseInput) => Promise<{ error: string | null }>;
  expense?: ExpenseWithRelations;
  defaultCategoryId?: string | null;
  submitLabel?: string;
};

export function ExpenseForm({
  householdId,
  members,
  categories,
  currentUserId,
  onSubmit,
  expense,
  defaultCategoryId = null,
  submitLabel = "Guardar gasto",
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const [amount, setAmount] = useState(toCents(expense?.amount ?? 0));
  const [categoryId, setCategoryId] = useState<string | null>(
    expense?.category_id ?? defaultCategoryId,
  );
  const [paidBy, setPaidBy] = useState(expense?.paid_by ?? currentUserId);
  const [description, setDescription] = useState(expense?.description ?? "");
  const [quantity, setQuantity] = useState(expense?.quantity ?? "");
  const [spentOn, setSpentOn] = useState(expense?.spent_on ?? todayInMexico());
  const [showDate, setShowDate] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState(expense?.receipt_url ?? "");
  const [uploading, setUploading] = useState(false);

  const memberIds = useMemo(() => members.map((m) => m.id), [members]);
  const initialSplit = useMemo<SplitMap>(() => {
    if (expense?.shares?.length) {
      return Object.fromEntries(
        expense.shares.map((s) => [s.user_id, toCents(s.amount)]),
      );
    }
    return splitEvenCents(toCents(expense?.amount ?? 0), memberIds);
  }, [expense, memberIds]);

  // custom = o usuario mexeu no reparto. Se ficar false, manda shares
  // null e o banco aplica o 50/50 com o centavo residual fixo.
  const [custom, setCustom] = useState(false);
  const [showSplit, setShowSplit] = useState(false);
  const [split, setSplit] = useState<SplitMap>(initialSplit);

  const effectiveSplit = custom ? split : splitEvenCents(amount, memberIds);
  const category = categories.find((c) => c.id === categoryId);

  async function onPickReceipt(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    const { data, error: uploadError } = await uploadReceipt(householdId, file);
    setUploading(false);
    if (uploadError) setError(uploadError);
    else if (data) setReceiptUrl(data);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);

    const result = await onSubmit({
      householdId,
      description,
      categoryId,
      amountCents: amount,
      paidBy,
      spentOn,
      quantity: category?.tracks_qty && quantity ? String(quantity) : null,
      shares: custom
        ? memberIds.map((id) => ({ user_id: id, cents: split[id] ?? 0 }))
        : null,
      receiptUrl: receiptUrl || null,
    });

    if (result.error) {
      setError(result.error);
      setPending(false);
    }
    // Sucesso: quem chamou navega, entao o pending fica ate a troca de tela.
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div>
        <Label htmlFor="amount">Monto</Label>
        <MoneyInput
          id="amount"
          value={amount}
          onChange={setAmount}
          autoFocus={!expense}
        />
      </div>

      <div>
        <Label>Categoria</Label>
        <CategoryChips
          categories={categories}
          value={categoryId}
          onChange={setCategoryId}
        />
      </div>

      {category?.tracks_qty ? (
        <div>
          <Label htmlFor="quantity">Cantidad ({category.name})</Label>
          <Input
            id="quantity"
            type="text"
            inputMode="decimal"
            value={quantity ?? ""}
            onChange={(e) => setQuantity(e.target.value.replace(/[^\d.]/g, ""))}
            placeholder="ej. 2"
          />
        </div>
      ) : null}

      <div>
        <Label>Quien pago</Label>
        <div className="flex gap-2">
          {members.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setPaidBy(m.id)}
              className={cn(
                "flex flex-1 items-center gap-2 rounded-xl border px-3 py-2.5 text-sm",
                paidBy === m.id
                  ? "border-primary bg-primary/10"
                  : "border-border bg-surface",
              )}
              aria-pressed={paidBy === m.id}
            >
              <PersonAvatar profile={m} size="sm" />
              <span className="truncate">
                {m.id === currentUserId ? "Yo" : m.display_name}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label htmlFor="description">Descripcion</Label>
        <Input
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={category?.name ?? "Gasto"}
        />
      </div>

      <div className="rounded-xl border border-border bg-surface">
        <button
          type="button"
          onClick={() => setShowSplit((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-left"
        >
          <span className="text-sm">
            Dividir:{" "}
            <strong>
              {custom
                ? members
                    .map((m) => formatCents(effectiveSplit[m.id] ?? 0))
                    .join(" / ")
                : "50/50"}
            </strong>
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 transition-transform",
              showSplit && "rotate-180",
            )}
          />
        </button>
        {showSplit ? (
          <div className="border-t border-border p-4">
            <SplitEditor
              members={members}
              totalCents={amount}
              value={effectiveSplit}
              onChange={(next) => {
                setCustom(true);
                setSplit(next);
              }}
            />
            {custom ? (
              <button
                type="button"
                className="mt-3 text-xs text-primary underline"
                onClick={() => {
                  setCustom(false);
                  setSplit(splitEvenCents(amount, memberIds));
                }}
              >
                Volver a 50/50
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm">
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Camera className="h-4 w-4" />
          )}
          {receiptUrl ? "Recibo adjunto" : "Adjuntar recibo"}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => onPickReceipt(e.target.files?.[0])}
          />
        </label>
        {showDate ? (
          <Input
            type="date"
            value={spentOn}
            onChange={(e) => setSpentOn(e.target.value)}
            className="flex-1"
          />
        ) : (
          <button
            type="button"
            onClick={() => setShowDate(true)}
            className="text-sm text-primary underline"
          >
            Cambiar fecha
          </button>
        )}
      </div>

      <FieldError>{error}</FieldError>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={pending || uploading || amount <= 0}
      >
        {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : submitLabel}
      </Button>
    </form>
  );
}
