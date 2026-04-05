-- ワケルン カテゴリ（勘定科目）プリセット
-- icon カラムには lucide-react のコンポーネント名を文字列で保存する

-- 収入
INSERT INTO categories (code, official_name, friendly_name, description, type, is_default, is_visible, sort_order, icon) VALUES
  ('sales', '売上高', '受け取った報酬', 'お客さんから受け取った仕事の報酬です', 'income', 1, 1, 10, 'Banknote'),
  ('other_income', '雑収入', 'そのほかの収入', '上記以外の収入（キャッシュバック・副収入など）', 'income', 1, 1, 20, 'Coins');

-- 経費
INSERT INTO categories (code, official_name, friendly_name, description, type, is_default, is_visible, sort_order, icon) VALUES
  ('travel', '旅費交通費', '交通費', '電車・バス・タクシー・ガソリン代など', 'expense', 1, 1, 110, 'Train'),
  ('communication', '通信費', '通信費', 'スマホ代・インターネット回線・サーバー代など', 'expense', 1, 1, 120, 'Smartphone'),
  ('rent', '地代家賃', 'オフィス・作業場の家賃', '自宅やコワーキングスペースの家賃です', 'expense', 1, 1, 130, 'Building2'),
  ('utilities', '水道光熱費', '電気・ガス・水道', '仕事で使う電気・ガス・水道の料金', 'expense', 1, 1, 140, 'Zap'),
  ('supplies', '消耗品費', '消耗品', '文房具・備品など10万円未満のもの', 'expense', 1, 1, 150, 'Package'),
  ('books', '新聞図書費', '本・資料・セミナー代', '専門書・雑誌・セミナー受講料など', 'expense', 1, 1, 160, 'BookOpen'),
  ('entertainment', '接待交際費', '接待・打ち合わせの飲食代', '仕事関係の会食・打ち合わせのカフェ代など', 'expense', 1, 0, 170, 'Utensils'),
  ('outsourcing', '外注工賃', '外注費', 'ほかの人に仕事を頼んだ費用', 'expense', 1, 0, 180, 'Users'),
  ('postage', '荷造運賃', '郵送・宅配の費用', '切手・宅配便・ゆうパックなど', 'expense', 1, 0, 190, 'Mail'),
  ('welfare', '福利厚生費', '福利厚生費', '健康診断・慶弔費など', 'expense', 1, 0, 200, 'HeartHandshake'),
  ('advertising', '広告宣伝費', '広告・宣伝の費用', '名刺印刷・広告出稿・チラシなど', 'expense', 1, 0, 210, 'Megaphone'),
  ('misc', '雑費', 'そのほかの経費', 'どのカテゴリにも当てはまらない経費', 'expense', 1, 1, 999, 'MoreHorizontal');

-- 資産（裏側で複式簿記用）
INSERT INTO categories (code, official_name, friendly_name, description, type, is_default, is_visible, sort_order, icon) VALUES
  ('cash', '現金', '現金', '手持ちの現金', 'asset', 1, 0, 1010, 'Wallet'),
  ('bank', '普通預金', '銀行口座', '銀行に預けているお金', 'asset', 1, 0, 1020, 'Landmark'),
  ('accounts_receivable', '売掛金', 'まだ届いていない入金', '請求したけどまだ振り込まれていないお金', 'asset', 1, 0, 1030, 'Hourglass');

-- 負債
INSERT INTO categories (code, official_name, friendly_name, description, type, is_default, is_visible, sort_order, icon) VALUES
  ('accounts_payable', '未払金', 'まだ払っていないお金', 'クレジットカードで買ったけど、まだ引き落とされていないお金', 'liability', 1, 0, 2010, 'CreditCard');
