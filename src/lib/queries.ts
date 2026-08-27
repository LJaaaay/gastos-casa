"use client";

import { createClient } from "@/lib/supabase/client";
import type {
  AuditEntry,
  Category,
  ExpenseWithRelations,
  Household,
  OpenBalance,
  Profile,
  RecurringStatus,
  Settlement,
} from "@/lib/types";

const EXPENSE_SELECT =
  "*, category:categories(id,name,icon,tracks_qty), shares:expense_shares(user_id,amount)";

export type HouseholdContext = {
  userId: string;
  household: Household;
  members: Profile[];
  me: Profile;
  partner: Profile | null;
};

/**
 * Casa do usuario logado + membros. Retorna null quando o usuario
 * ainda nao entrou em nenhuma casa (manda para /onboarding).
 */
export async function fetchHouseholdContext(): Promise<HouseholdContext | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: membership } = await supabase
    .from("household_members")
    .select("household:households(id,name,invite_code)")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  const household = membership?.household as unknown as Household | undefined;
  if (!household) return null;

  const { data: memberRows } = await supabase
    .from("household_members")
    .select("profile:profiles(id,display_name,avatar_color)")
    .eq("household_id", household.id);

  const members = ((memberRows ?? [])
    .map((r) => r.profile as unknown as Profile)
    .filter(Boolean) as Profile[]).sort((a, b) => a.id.localeCompare(b.id));

  const me = members.find((m) => m.id === user.id) ?? {
    id: user.id,
    display_name: user.email?.split("@")[0] ?? "Yo",
    avatar_color: "#6366f1",
  };

  return {
    userId: user.id,
    household,
    members,
    me,
    partner: members.find((m) => m.id !== user.id) ?? null,
  };
}

export async function fetchBalances(householdId: string): Promise<OpenBalance[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("v_open_balances")
    .select("*")
    .eq("household_id", householdId);
  return (data ?? []) as OpenBalance[];
}

export async function fetchCategories(householdId: string): Promise<Category[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("categories")
    .select("*")
    .eq("household_id", householdId)
    .order("sort_order", { ascending: true });
  return (data ?? []) as Category[];
}

export async function fetchRecurringStatus(
  householdId: string,
): Promise<RecurringStatus[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("v_recurring_status")
    .select("*")
    .eq("household_id", householdId);
  return (data ?? []) as RecurringStatus[];
}

export type ExpenseFilters = {
  month?: string; // '2026-08'
  categoryId?: string;
  paidBy?: string;
  onlyOpen?: boolean;
  limit?: number;
};

export async function fetchExpenses(
  householdId: string,
  filters: ExpenseFilters = {},
): Promise<ExpenseWithRelations[]> {
  const supabase = createClient();
  let q = supabase
    .from("expenses")
    .select(EXPENSE_SELECT)
    .eq("household_id", householdId)
    .order("spent_on", { ascending: false })
    .order("created_at", { ascending: false });

  if (filters.month) {
    const [y, m] = filters.month.split("-").map(Number);
    const from = `${filters.month}-01`;
    const to = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
    q = q.gte("spent_on", from).lt("spent_on", to);
  }
  if (filters.categoryId) q = q.eq("category_id", filters.categoryId);
  if (filters.paidBy) q = q.eq("paid_by", filters.paidBy);
  if (filters.onlyOpen) q = q.is("settlement_id", null);
  if (filters.limit) q = q.limit(filters.limit);

  const { data } = await q;
  return (data ?? []) as unknown as ExpenseWithRelations[];
}

export async function fetchExpense(
  id: string,
): Promise<ExpenseWithRelations | null> {
  const supabase = createClient();
  const { data } = await supabase
    .from("expenses")
    .select(EXPENSE_SELECT)
    .eq("id", id)
    .maybeSingle();
  return (data as unknown as ExpenseWithRelations) ?? null;
}

export async function fetchExpenseAudit(expenseId: string): Promise<AuditEntry[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("expense_audit")
    .select("id,expense_id,action,actor,before,after,at")
    .eq("expense_id", expenseId)
    .order("at", { ascending: false });
  return (data ?? []) as AuditEntry[];
}

export async function fetchSettlements(householdId: string): Promise<Settlement[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("settlements")
    .select("*")
    .eq("household_id", householdId)
    .order("closed_at", { ascending: false });
  return (data ?? []) as Settlement[];
}

/** Meses que tem lancamento, para o filtro do historico. */
export async function fetchExpenseMonths(householdId: string): Promise<string[]> {
  const supabase = createClient();
  const { data } = await supabase
    .from("expenses")
    .select("spent_on")
    .eq("household_id", householdId)
    .order("spent_on", { ascending: false });
  const months = new Set((data ?? []).map((r) => String(r.spent_on).slice(0, 7)));
  return [...months];
}

/** URL assinada do recibo, valida por 10 minutos. */
export async function fetchReceiptUrl(path: string): Promise<string | null> {
  const supabase = createClient();
  const { data } = await supabase.storage
    .from("receipts")
    .createSignedUrl(path, 60 * 10);
  return data?.signedUrl ?? null;
}
