-- settings テーブルに住所・マイナンバー関連カラムを追加
-- マイナンバーはローカル DB に平文で保存される。バックアップファイルを他者に渡す際は十分に注意すること。

ALTER TABLE settings ADD COLUMN postal_code TEXT NOT NULL DEFAULT '';
ALTER TABLE settings ADD COLUMN address TEXT NOT NULL DEFAULT '';
ALTER TABLE settings ADD COLUMN my_number TEXT NOT NULL DEFAULT '';
