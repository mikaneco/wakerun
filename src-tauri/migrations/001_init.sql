-- ワケルン 初期スキーマ
-- 金額は全て円（整数）で保存する

PRAGMA foreign_keys = ON;

-- ユーザー設定（1レコードのみ）
CREATE TABLE settings (
    id INTEGER PRIMARY KEY DEFAULT 1,
    user_name TEXT NOT NULL DEFAULT '',
    business_type TEXT NOT NULL DEFAULT '',
    tax_filing_type TEXT NOT NULL DEFAULT 'blue65',
    fiscal_year INTEGER NOT NULL DEFAULT 2025,
    ai_provider TEXT,
    ai_api_key TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    CHECK (id = 1)
);

-- 勘定科目マスタ
CREATE TABLE categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    official_name TEXT NOT NULL,
    friendly_name TEXT NOT NULL,
    description TEXT,
    type TEXT NOT NULL, -- 'income'|'expense'|'asset'|'liability'
    is_default BOOLEAN NOT NULL DEFAULT 1,
    is_visible BOOLEAN NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    icon TEXT -- lucide-react アイコン名（例: 'Train'）
);
CREATE INDEX idx_categories_type ON categories(type);

-- 取引先マスタ
CREATE TABLE contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'client', -- 'client'|'vendor'
    memo TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_contacts_type ON contacts(type);

-- 銀行口座・支払い手段
CREATE TABLE accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL, -- 'cash'|'bank'|'credit_card'|'epay'
    friendly_name TEXT,
    initial_balance INTEGER NOT NULL DEFAULT 0,
    is_default BOOLEAN NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 取引記録
CREATE TABLE transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date DATE NOT NULL,
    type TEXT NOT NULL, -- 'income'|'expense'|'transfer'
    amount INTEGER NOT NULL,
    tax_amount INTEGER NOT NULL DEFAULT 0,
    category_id INTEGER REFERENCES categories(id),
    account_id INTEGER REFERENCES accounts(id),
    contact_id INTEGER REFERENCES contacts(id),
    memo TEXT,
    receipt_path TEXT,
    is_tax_deductible BOOLEAN NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_transactions_date ON transactions(date);
CREATE INDEX idx_transactions_type ON transactions(type);
CREATE INDEX idx_transactions_category ON transactions(category_id);

-- 複式簿記の仕訳
CREATE TABLE journal_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    transaction_id INTEGER REFERENCES transactions(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    debit_category_id INTEGER REFERENCES categories(id),
    credit_category_id INTEGER REFERENCES categories(id),
    amount INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_journal_entries_tx ON journal_entries(transaction_id);

-- 家事按分ルール
CREATE TABLE allocation_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER REFERENCES categories(id),
    business_percent INTEGER NOT NULL,
    reason TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 固定資産台帳
CREATE TABLE fixed_assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    purchase_date DATE NOT NULL,
    purchase_amount INTEGER NOT NULL,
    useful_life INTEGER NOT NULL,
    depreciation_method TEXT NOT NULL DEFAULT 'straight',
    memo TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 控除情報
CREATE TABLE deductions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fiscal_year INTEGER NOT NULL,
    type TEXT NOT NULL,
    amount INTEGER NOT NULL,
    memo TEXT
);
CREATE INDEX idx_deductions_year ON deductions(fiscal_year);

-- ルールベースアドバイス履歴
CREATE TABLE advice_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    advice_key TEXT NOT NULL,
    shown_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    dismissed BOOLEAN NOT NULL DEFAULT 0
);

-- 初期 settings レコードを挿入
INSERT INTO settings (id, user_name, business_type, tax_filing_type, fiscal_year)
VALUES (1, '', '', 'blue65', 2025);

-- デフォルトで現金口座を1つ作成
INSERT INTO accounts (name, type, friendly_name, initial_balance, is_default, sort_order)
VALUES ('現金', 'cash', '手持ちの現金', 0, 1, 0);
