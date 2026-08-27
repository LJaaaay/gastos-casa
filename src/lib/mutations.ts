"use client";

import { createClient } from "@/lib/supabase/client";
import { centsToNumeric } from "@/lib/money";
import type { SharePayload } from "@/lib/types";

export type Result<T = void> = { data: T | null; error: string | null };

const ok = <T,>(data: T): Result<T> => ({ data, error: null });
const fail = <T,>(error: string): Result<T> => ({ data: null, error });

export type ExpenseInput = {
  householdId: string;
  description: string;
  categoryId: string | null;
  amountCents: number;
  paidBy: string;
  spentOn: string;
  quantity: string | null;
  /** null = deixa o banco aplicar o 50/50 com o centavo residual fixo. */
  shares: { user_id: string; cents: number }[] | null;
  receiptUrl: string | null;
};

function toSharePayload(
  shares: ExpenseInput["shares"],
  amountCents: number,
): SharePayload[] | null | "mismatch" {
  if (!shares || shares.length === 0) return null;
  const total = shares.reduce((acc, s) => acc + s.cents, 0);
  if (total !== amountCents) return "mismatch";
  return shares.map((s) => ({
    user_id: s.user_id,
    amount: centsToNumeric(s.cents),
  }));
}

// =========================================================
// Despesas
// =========================================================
export async function createExpense(input: ExpenseInput): Promise<Result<string>> {
  if (input.amountCents <= 0) return fail("El monto tiene que ser mayor a cero");
  if (!input.paidBy) return fail("Elige quien pago");

  const shares = toSharePayload(input.shares, input.amountCents);
  if (shares === "mismatch") return fail("El reparto no suma el total");

  const supabase = createClient();
  const { data, error } = await supabase.rpc("create_expense", {
    p_household: input.householdId,
    p_description: input.description || "Gasto",
    p_category: input.categoryId,
    p_amount: centsToNumeric(input.amountCents),
    p_paid_by: input.paidBy,
    p_spent_on: input.spentOn || null,
    p_quantity: input.quantity || null,
    p_shares: shares,
  });
  if (error) return fail(error.message);

  if (input.receiptUrl && data) {
    await supabase
      .from("expenses")
      .update({ receipt_url: input.receiptUrl })
      .eq("id", data as string);
  }

  return ok(data as string);
}

export async function updateExpense(
  expenseId: string,
  input: ExpenseInput,
): Promise<Result<string>> {
  if (input.amountCents <= 0) return fail("El monto tiene que ser mayor a cero");

  const shares = toSharePayload(input.shares, input.amountCents);
  if (shares === "mismatch") return fail("El reparto no suma el total");

  const supabase = createClient();
  const { error } = await supabase.rpc("update_expense", {
    p_expense: expenseId,
    p_description: input.description || "Gasto",
    p_category: input.categoryId,
    p_amount: centsToNumeric(input.amountCents),
    p_paid_by: input.paidBy,
    p_spent_on: input.spentOn || null,
    p_quantity: input.quantity || null,
    p_shares: shares,
  });
  if (error) return fail(error.message);

  if (input.receiptUrl) {
    await supabase
      .from("expenses")
      .update({ receipt_url: input.receiptUrl })
      .eq("id", expenseId);
  }

  return ok(expenseId);
}

export async function deleteExpense(expenseId: string): Promise<Result> {
  const supabase = createClient();
  const { error } = await supabase.from("expenses").delete().eq("id", expenseId);
  return error ? fail(error.message) : ok(undefined);
}

export async function uploadReceipt(
  householdId: string,
  file: File,
): Promise<Result<string>> {
  const supabase = createClient();
  const ext = file.name.split(".").pop() ?? "jpg";
  const path = `${householdId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("receipts")
    .upload(path, file, { upsert: false });
  return error ? fail(error.message) : ok(path);
}

// =========================================================
// Fechamento
// =========================================================
export async function closePeriod(
  householdId: string,
  label: string,
  notes: string,
): Promise<Result> {
  if (!label.trim()) return fail("Falta el periodo");
  const supabase = createClient();
  const { error } = await supabase.rpc("close_period", {
    p_household: householdId,
    p_label: label.trim(),
    p_notes: notes.trim() || null,
  });
  return error ? fail(error.message) : ok(undefined);
}

export async function reopenPeriod(settlementId: string): Promise<Result> {
  const supabase = createClient();
  const { error } = await supabase.rpc("reopen_period", {
    p_settlement: settlementId,
  });
  return error ? fail(error.message) : ok(undefined);
}

// =========================================================
// Onboarding / perfil / casa
// =========================================================
export async function updateOwnProfile(
  displayName: string,
  avatarColor?: string,
): Promise<Result> {
  if (!displayName.trim()) return fail("Escribe tu nombre");
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Sesion expirada");

  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: displayName.trim(),
      ...(avatarColor ? { avatar_color: avatarColor } : {}),
    })
    .eq("id", user.id);
  return error ? fail(error.message) : ok(undefined);
}

export async function createHousehold(name: string): Promise<Result> {
  if (!name.trim()) return fail("Ponle un nombre a la casa");
  const supabase = createClient();
  const { error } = await supabase.rpc("create_household", { p_name: name.trim() });
  return error ? fail(error.message) : ok(undefined);
}

export async function joinHousehold(code: string): Promise<Result> {
  if (!code.trim()) return fail("Pega el codigo de invitacion");
  const supabase = createClient();
  const { error } = await supabase.rpc("join_household", { p_code: code.trim() });
  return error ? fail("Codigo invalido") : ok(undefined);
}

export async function renameHousehold(
  householdId: string,
  name: string,
): Promise<Result> {
  if (!name.trim()) return fail("Ponle un nombre a la casa");
  const supabase = createClient();
  const { error } = await supabase
    .from("households")
    .update({ name: name.trim() })
    .eq("id", householdId);
  return error ? fail(error.message) : ok(undefined);
}

// =========================================================
// Categorias
// =========================================================
export type CategoryInput = {
  id?: string;
  householdId: string;
  name: string;
  icon: string;
  isRecurring: boolean;
  tracksQty: boolean;
  sortOrder: number;
};

export async function saveCategory(input: CategoryInput): Promise<Result> {
  if (!input.name.trim()) return fail("Ponle un nombre");
  const supabase = createClient();
  const payload = {
    household_id: input.householdId,
    name: input.name.trim(),
    icon: input.icon,
    is_recurring: input.isRecurring,
    tracks_qty: input.tracksQty,
    sort_order: input.sortOrder,
  };
  const { error } = input.id
    ? await supabase.from("categories").update(payload).eq("id", input.id)
    : await supabase.from("categories").insert(payload);
  return error ? fail(error.message) : ok(undefined);
}

export async function deleteCategory(id: string): Promise<Result> {
  const supabase = createClient();
  const { error } = await supabase.from("categories").delete().eq("id", id);
  return error ? fail(error.message) : ok(undefined);
}

// =========================================================
// Sessao
// =========================================================
export async function signOut(): Promise<Result> {
  const supabase = createClient();
  const { error } = await supabase.auth.signOut();
  return error ? fail(error.message) : ok(undefined);
}
