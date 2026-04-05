-- transfer 取引の移動先口座を保存するためのカラム追加
-- 以前は journal_entries 側にしか持てず、残高集計で使えなかった。

ALTER TABLE transactions ADD COLUMN to_account_id INTEGER REFERENCES accounts(id);
CREATE INDEX idx_transactions_to_account ON transactions(to_account_id);
