export type Profile = {
  id: string;
  display_name: string;
  avatar_color: string | null;
};

export type Household = {
  id: string;
  name: string;
  invite_code: string;
};

export type Category = {
  id: string;
  household_id: string;
  name: string;
  icon: string | null;
  is_recurring: boolean;
  tracks_qty: boolean;
  sort_order: number;
};

export type ExpenseShare = {
  expense_id: string;
  user_id: string;
  amount: string;
};

export type Expense = {
  id: string;
  household_id: string;
  description: string;
  category_id: string | null;
  amount: string;
  quantity: string | null;
  paid_by: string;
  spent_on: string;
  receipt_url: string | null;
  settlement_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type ExpenseWithRelations = Expense & {
  category: Pick<Category, "id" | "name" | "icon" | "tracks_qty"> | null;
  shares: Pick<ExpenseShare, "user_id" | "amount">[];
};

export type OpenBalance = {
  household_id: string;
  user_id: string;
  total_paid: string;
  total_owed: string;
  balance: string;
};

export type RecurringStatus = {
  household_id: string;
  category_id: string;
  category_name: string;
  last_expense_id: string;
  last_amount: string;
  last_paid_on: string;
  last_paid_by: string;
};

export type Settlement = {
  id: string;
  household_id: string;
  period_label: string;
  from_user: string | null;
  to_user: string | null;
  amount: string;
  closed_by: string;
  closed_at: string;
  notes: string | null;
};

export type AuditEntry = {
  id: number;
  expense_id: string;
  action: "create" | "update" | "delete";
  actor: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  at: string;
};

/** Rateio no formato aceito pelas RPCs create_expense / update_expense. */
export type SharePayload = { user_id: string; amount: string };
