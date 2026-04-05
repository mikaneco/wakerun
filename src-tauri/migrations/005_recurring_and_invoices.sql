-- 定期取引・請求書機能のためのテーブル追加

-- 定期取引ルール
CREATE TABLE recurring_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL, -- 'income' | 'expense' | 'transfer'
    amount INTEGER NOT NULL,
    category_id INTEGER REFERENCES categories(id),
    account_id INTEGER REFERENCES accounts(id),
    to_account_id INTEGER REFERENCES accounts(id),
    contact_id INTEGER REFERENCES contacts(id),
    memo TEXT,
    frequency TEXT NOT NULL DEFAULT 'monthly', -- MVP は monthly のみ
    day_of_month INTEGER NOT NULL, -- 1-31、月末を超える場合は月末日に丸める
    start_date DATE NOT NULL,
    end_date DATE,
    is_active BOOLEAN NOT NULL DEFAULT 1,
    last_posted_date DATE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_recurring_active ON recurring_rules(is_active);

-- 請求書
CREATE TABLE invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_number TEXT NOT NULL UNIQUE,
    issue_date DATE NOT NULL,
    due_date DATE,
    contact_id INTEGER REFERENCES contacts(id),
    status TEXT NOT NULL DEFAULT 'draft', -- 'draft' | 'sent' | 'paid' | 'cancelled'
    subject TEXT, -- 件名（例: 2025 年 3 月分 デザイン制作料）
    subtotal INTEGER NOT NULL DEFAULT 0,
    tax_amount INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL DEFAULT 0,
    memo TEXT,
    linked_transaction_id INTEGER REFERENCES transactions(id),
    paid_date DATE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_issue_date ON invoices(issue_date);

-- 請求書明細
CREATE TABLE invoice_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    quantity REAL NOT NULL DEFAULT 1,
    unit_price INTEGER NOT NULL DEFAULT 0,
    tax_rate INTEGER NOT NULL DEFAULT 10, -- 10 | 8 | 0
    amount INTEGER NOT NULL DEFAULT 0, -- 税抜き小計 (数量 × 単価)
    sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_invoice_items_invoice ON invoice_items(invoice_id);

-- settings に請求書発行事業者情報を追加
ALTER TABLE settings ADD COLUMN invoice_registration_number TEXT NOT NULL DEFAULT '';
ALTER TABLE settings ADD COLUMN invoice_bank_info TEXT NOT NULL DEFAULT '';
ALTER TABLE settings ADD COLUMN invoice_prefix TEXT NOT NULL DEFAULT 'INV-';
ALTER TABLE settings ADD COLUMN invoice_next_number INTEGER NOT NULL DEFAULT 1;
