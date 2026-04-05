# Wakerun

フリーランスのための、**完全ローカル動作**する日本語会計ソフト (OSS)。確定申告に必要な帳簿を、会計知識がなくてもステップ形式で作成できます。

- **完全無料・MIT ライセンス**
- **完全ローカル動作** — データは PC 内の SQLite のみに保存、クラウド不要
- **やさしい日本語 UI** — 会計用語を全てやさしい名前に置き換え
- **青色申告 / 白色申告対応** — 損益計算書・月別・減価償却・貸借対照表・確定申告書を自動生成
- **インボイス制度対応** — 適格請求書の発行 (登録番号の有無で自動切替)
- **AI アシスト (オプション)** — レシート OCR・カテゴリ自動提案

---

## 主な機能

### 記帳

- 4 ステップの記帳ウィザード (受け取った / 使った / 移動した)
- **ホームから「レシートから記録」** — 写真 / PDF をアップロードするだけ
- **AI レシート OCR** — 添付画像 / PDF から日付・金額・店舗・カテゴリを自動抽出 (Anthropic Claude / OpenAI / Google Gemini / Ollama 対応)
- **AI カテゴリ自動提案** — メモや取引先からふさわしいカテゴリをサジェスト
- **外貨入力ヘルパー** — USD 等 12 通貨に対応、レート手入力で JPY 自動換算
- 領収書の添付 (画像・PDF)、ライトボックス表示
- 取引の編集・削除

### レポート

- 月ごとのまとめ (12 ヶ月の SVG バーチャート)
- カテゴリ別のまとめ (月単位 / 年単位切替)
- 残高の確認 (口座別の現在残高)

### 確定申告

- **確定申告ウィザード** — 7 ステップで準備から納税まで案内 (Wakerun 内の 4 ステップ + Wakerun 外の e-Tax / 納税手順ガイド)
- **国税庁様式の提出書類 PDF 自動生成** — 青色申告決算書 4 ページ + 確定申告書 第一表（登録番号・区分記載・復興特別所得税対応）
- 所得税額の概算計算 (2024 年度速算表)
- e-Tax 向け XML / CSV 出力 (手入力時の参照用)
- 各種控除入力 (社会保険料 / 生命保険 / 地震保険 / iDeCo / 小規模企業共済 / 医療費 / 寄付金 / 配偶者 / 扶養)

### 請求書

- **インボイス制度対応** — 登録番号 (T+13 桁) の有無で自動的に 2 モード切替
- 明細の税率別管理 (10% / 8% / 非課税)
- 請求書番号の自動採番
- PDF 出力 (適格請求書様式 or 通常請求書様式)
- **「入金済みにする」ワンクリック** — 請求書 ↔ 取引の自動紐付け

### データ管理

- **自動バックアップ** — 起動時に AppData へ 1 日 1 回、3 世代まで自動保存
- **.wakerun ファイル** によるフル バックアップ / リストア
- **CSV インポート** — 銀行・カード明細の一括取込 (カラム自動マッピング、重複検出付き)
- CSV エクスポート
- **データの完全初期化** (二段階確認付き)

### 自動化

- **定期取引** — 家賃・サブスクなど毎月の固定費を自動記帳 (月末超過は月末日に調整)
- **固定資産台帳** — 減価償却 (定額法・定率法) の自動計算
- **家事按分ルール** — 経費のカテゴリ別に事業使用率を設定、確定申告集計に自動反映
- **ルールベースアドバイス** — 青色申告提案 / iDeCo 推奨 / 年末リマインダー 等 9 種類

### UI

- **freee 風のクリーンなブルー系デザイン**
- **サイドナビゲーション** (ホーム / お金の記録 / 請求書 / レポート / 確定申告 / 設定)
- **設定画面は左メニュー + 右コンテンツ** の 2 カラム構成
- **日本式カスタム DatePicker** (カレンダー日曜始まり、日曜赤・土曜青)
- Toast 通知・確認ダイアログ・画像ライトボックスなど共通 UI
- アイコンは `lucide-react` で統一 (絵文字は一切使わない)
- パンくずリスト・ブレッドクラムも全て日本語

---

## 技術スタック

| レイヤ | 使用技術 |
| --- | --- |
| シェル | Tauri v2 (Rust + WebView) |
| フロント | React 18 + TypeScript + Vite 5 |
| スタイル | Tailwind CSS v3 + CSS 変数 |
| UI プリミティブ | Radix UI (Dialog / Tooltip / Slot / Label) |
| アイコン | lucide-react |
| 状態管理 | Zustand |
| DB | SQLite (`@tauri-apps/plugin-sql`) |
| PDF 生成 | jspdf + html2canvas |
| HTTP | `@tauri-apps/plugin-http` (CORS 回避) |
| ファイル IO | `@tauri-apps/plugin-fs` (自動バックアップ) |
| 外部リンク | `@tauri-apps/plugin-opener` |

---

## 開発

### 前提

- Node.js 20 以上
- Rust + Cargo
- Tauri の前提条件 ([公式ドキュメント](https://tauri.app/start/prerequisites/) 参照)

### 開発モードで起動

```bash
npm install
npm run tauri:dev
```

初回は Rust 依存のコンパイルに 5〜15 分ほどかかります。2 回目以降はキャッシュが効いて数秒で起動します。

### 型チェック + ビルド

```bash
npm run build
```

TypeScript の型チェック + Vite のプロダクションビルドを実行します。

### 配布用バイナリのビルド

```bash
npm run tauri:build
```

プラットフォームに応じて以下が生成されます:

- **macOS**: `src-tauri/target/release/bundle/macos/Wakerun.app` + `dmg/`
- **Windows**: `src-tauri/target/release/bundle/msi/*.msi`
- **Linux**: `src-tauri/target/release/bundle/appimage/*.AppImage` + `deb/`

### アイコンの再生成

```bash
npx @tauri-apps/cli icon app-icon.svg
```

`app-icon.svg` を編集した後に実行すれば、全プラットフォーム用アイコンが自動生成されます。

---

## CI / リリース

### CI (継続的インテグレーション)

`main` ブランチへの push と Pull Request で自動的に以下が実行されます (`.github/workflows/ci.yml`):

- **Frontend**: `npm run typecheck` + `npm run build` + 絵文字混入チェック
- **Rust**: `cargo check --locked` (Tauri 側)

### リリース (自動ビルド + GitHub Release)

バージョンタグを push すると、macOS (Apple Silicon + Intel) / Windows / Linux のバイナリを自動ビルドし、**GitHub の Draft Release に成果物をアップロード**します (`.github/workflows/release.yml`):

```bash
# 1. src-tauri/tauri.conf.json の version を更新
# 2. git でコミット
git add src-tauri/tauri.conf.json
git commit -m "Release v0.2.0"

# 3. タグを打って push
git tag v0.2.0
git push origin v0.2.0
```

GitHub Actions が完走すると、リリース一覧に Draft として以下の成果物が並びます:

- `Wakerun_0.2.0_aarch64.dmg` (macOS Apple Silicon)
- `Wakerun_0.2.0_x64.dmg` (macOS Intel)
- `Wakerun_0.2.0_x64_en-US.msi` (Windows)
- `wakerun_0.2.0_amd64.AppImage` (Linux AppImage)
- `wakerun_0.2.0_amd64.deb` (Linux deb)

内容を確認してから手動で Publish してください。

### 手動リリース実行

タグを打たずに手動でリリースビルドを回したい場合、GitHub の Actions タブから `Release` ワークフローを選び「Run workflow」をクリックできます。

---

## プロジェクト構成

```bash
wakerun/
├── src-tauri/                 # Tauri (Rust) バックエンド
│   ├── src/lib.rs             # プラグイン登録 + migrations 定義
│   ├── migrations/            # 5 migrations (初期 / seed / transfer / profile / recurring+invoices)
│   ├── capabilities/          # Tauri 権限設定
│   ├── icons/                 # アプリアイコン (自動生成)
│   └── tauri.conf.json
├── src/                       # React フロントエンド
│   ├── components/
│   │   ├── ui/                # 汎用UI (Button, Card, DatePicker, ConfirmDialog, Toast 等)
│   │   ├── layout/            # AppLayout, Sidebar, Breadcrumb, SetupGuard
│   │   ├── wizard/            # 初回セットアップウィザード
│   │   ├── dashboard/         # ホーム画面
│   │   ├── entries/           # 記帳・一覧・編集
│   │   ├── reports/           # レポート (月次・カテゴリ別・残高)
│   │   ├── tax-return/        # 確定申告 + ウィザード + PDF 出力
│   │   ├── invoices/          # 請求書 + PDF 出力
│   │   └── settings/          # 11 タブの設定画面
│   ├── lib/                   # ドメインロジック
│   │   ├── db.ts              # DB ヘルパー
│   │   ├── tax.ts             # 税額計算・集計
│   │   ├── ai.ts              # AI クライアント (4 プロバイダ)
│   │   ├── pdf.ts             # jspdf + html2canvas ラッパー
│   │   ├── csvImport.ts       # CSV パーサ + カラムマッピング
│   │   ├── autoBackup.ts      # 自動バックアップ
│   │   ├── recurring.ts       # 定期取引の自動ポスト
│   │   ├── depreciation.ts    # 減価償却計算
│   │   ├── receipts.ts        # 領収書画像圧縮
│   │   ├── etax.ts            # e-Tax 向け XML/CSV
│   │   ├── advice.ts          # ルールベースアドバイス
│   │   └── openExternal.ts    # 外部リンクヘルパー
│   ├── stores/                # Zustand ストア
│   ├── types/                 # TypeScript 型定義
│   ├── styles/global.css      # Tailwind + CSS 変数
│   ├── App.tsx                # ルーティング + 起動時処理
│   └── main.tsx
├── app-icon.svg               # アイコン元データ
├── wakerun-claude-code-instructions.md  # プロジェクト仕様書
└── README.md
```

---

## AI アシスタントの設定 (オプション)

AI 機能を使うには、設定 → AI アシスタント で以下のいずれかのプロバイダを選び、API キーを登録します。AI を使わなくても全機能は使えます。

- **Anthropic Claude** — Claude Sonnet 4.5 / 日本語精度が高い
- **OpenAI** — GPT-4o mini / 汎用
- **Google Gemini** — Gemini 2.5 Flash / **無料枠が広く試しやすい**
- **Ollama** — ローカル LLM、インターネット不要

API キーは PC 内のローカルデータベースにのみ保存され、外部に送信されることはありません。

---

## トラブルシューティング

### rustc のバージョン互換エラー

`Cargo.lock` で依存バージョンをピン留めしています。`cargo update` で上書きしないでください。誤って上書きした場合は以下で回復できます:

```bash
cd src-tauri
cargo update -p serde_with@3.18.0 --precise 3.12.0
cargo update -p time@0.3.47 --precise 0.3.41
```

### Vite のキャッシュエラー (`ENOENT: no such file or directory`)

依存関係のアンインストール後に Vite が古いキャッシュを参照していることがあります:

```bash
rm -rf node_modules/.vite
```

### Tauri WebView で外部リンクが開かない

これは仕様です。Wakerun 内では `openExternal()` ヘルパーを経由して `@tauri-apps/plugin-opener` でリンクを開いています。

---

## ライセンス

MIT License
