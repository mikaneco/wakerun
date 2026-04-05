export type TaxFilingType = "blue65" | "blue10" | "white";

export interface Settings {
  id: number;
  user_name: string;
  business_type: string;
  tax_filing_type: TaxFilingType;
  fiscal_year: number;
  postal_code: string;
  address: string;
  my_number: string;
  ai_provider: string | null;
  ai_api_key: string | null;
  invoice_registration_number: string;
  invoice_bank_info: string;
  invoice_prefix: string;
  invoice_next_number: number;
  created_at: string;
  updated_at: string;
}

export type CategoryType = "income" | "expense" | "asset" | "liability";

export interface Category {
  id: number;
  code: string;
  official_name: string;
  friendly_name: string;
  description: string | null;
  type: CategoryType;
  is_default: number;
  is_visible: number;
  sort_order: number;
  icon: string | null;
}

export type ContactType = "client" | "vendor";

export interface Contact {
  id: number;
  name: string;
  type: ContactType;
  memo: string | null;
  created_at: string;
}

export type AccountType = "cash" | "bank" | "credit_card" | "epay";

export interface Account {
  id: number;
  name: string;
  type: AccountType;
  friendly_name: string | null;
  initial_balance: number;
  is_default: number;
  sort_order: number;
  created_at: string;
}

export type TransactionType = "income" | "expense" | "transfer";

export interface Transaction {
  id: number;
  date: string;
  type: TransactionType;
  amount: number;
  tax_amount: number;
  category_id: number | null;
  account_id: number | null;
  to_account_id: number | null;
  contact_id: number | null;
  memo: string | null;
  receipt_path: string | null;
  is_tax_deductible: number;
  created_at: string;
  updated_at: string;
}

export interface MonthlySummary {
  income: number;
  expense: number;
  net: number;
}

export interface RecentEntry {
  id: number;
  date: string;
  type: TransactionType;
  amount: number;
  memo: string | null;
  category_friendly_name: string | null;
  category_icon: string | null;
  contact_name: string | null;
}

export interface TransactionListItem {
  id: number;
  date: string;
  type: TransactionType;
  amount: number;
  memo: string | null;
  category_id: number | null;
  category_friendly_name: string | null;
  category_icon: string | null;
  account_id: number | null;
  account_name: string | null;
  to_account_id: number | null;
  to_account_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  has_receipt: number; // 0 | 1
}

export interface TransactionFilter {
  type?: TransactionType | "all";
  keyword?: string;
  year?: number;
  month?: number;
}

export interface MonthlyBreakdownRow {
  month: number; // 1-12
  income: number;
  expense: number;
  net: number;
}

export interface CategoryBreakdownRow {
  category_id: number;
  category_friendly_name: string;
  category_icon: string | null;
  total: number;
}

export interface AllocationRule {
  id: number;
  category_id: number;
  business_percent: number;
  reason: string | null;
  created_at: string;
}

export interface AllocationRuleWithCategory extends AllocationRule {
  category_friendly_name: string;
  category_icon: string | null;
}

export type DepreciationMethod = "straight" | "declining";

export interface FixedAsset {
  id: number;
  name: string;
  purchase_date: string;
  purchase_amount: number;
  useful_life: number;
  depreciation_method: DepreciationMethod;
  memo: string | null;
  created_at: string;
}

export type DeductionType =
  | "social_insurance"
  | "life_insurance"
  | "earthquake_insurance"
  | "ideco"
  | "small_biz_mutual"
  | "medical"
  | "donation"
  | "spouse"
  | "dependent";

export interface Deduction {
  id: number;
  fiscal_year: number;
  type: DeductionType;
  amount: number;
  memo: string | null;
}

export interface AccountBalance {
  id: number;
  name: string;
  type: AccountType;
  initial_balance: number;
  income_total: number;
  expense_total: number;
  transfer_in: number;
  transfer_out: number;
  balance: number;
}

// ===== 定期取引 =====

export interface RecurringRule {
  id: number;
  name: string;
  type: TransactionType;
  amount: number;
  category_id: number | null;
  account_id: number | null;
  to_account_id: number | null;
  contact_id: number | null;
  memo: string | null;
  frequency: "monthly" | "yearly";
  day_of_month: number;
  start_date: string;
  end_date: string | null;
  is_active: number;
  last_posted_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface NewRecurringRuleInput {
  name: string;
  type: TransactionType;
  amount: number;
  category_id: number | null;
  account_id: number;
  to_account_id?: number | null;
  contact_id?: number | null;
  memo?: string | null;
  frequency?: "monthly" | "yearly";
  day_of_month: number;
  start_date: string;
  end_date?: string | null;
  is_active?: boolean;
}

// ===== 請求書 =====

export type InvoiceStatus = "draft" | "sent" | "paid" | "cancelled";

export interface Invoice {
  id: number;
  invoice_number: string;
  issue_date: string;
  due_date: string | null;
  contact_id: number | null;
  status: InvoiceStatus;
  subject: string | null;
  subtotal: number;
  tax_amount: number;
  total: number;
  memo: string | null;
  linked_transaction_id: number | null;
  paid_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItem {
  id: number;
  invoice_id: number;
  description: string;
  quantity: number;
  unit_price: number;
  tax_rate: number; // 10 | 8 | 0
  amount: number; // 税抜き小計
  sort_order: number;
}

export interface InvoiceWithItems extends Invoice {
  items: InvoiceItem[];
  contact_name: string | null;
}

export interface NewInvoiceInput {
  invoice_number?: string;
  issue_date: string;
  due_date?: string | null;
  contact_id: number | null;
  subject?: string | null;
  memo?: string | null;
  items: Array<{
    description: string;
    quantity: number;
    unit_price: number;
    tax_rate: number;
  }>;
}

export interface NewTransactionInput {
  date: string; // YYYY-MM-DD
  type: TransactionType;
  amount: number;
  category_id: number | null;
  account_id: number;
  to_account_id?: number | null; // for transfer
  contact_id?: number | null;
  memo?: string | null;
  receipt_data?: string | null; // data URL (base64)
}
