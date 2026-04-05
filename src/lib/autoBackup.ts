/**
 * 自動バックアップ。
 *
 * 起動時に Wakerun のデータ全体を .wakerun (JSON) として AppData/backups/ に保存する。
 * 同じ日のバックアップが既にあればスキップ。世代は 3 つまで保持してローテ。
 */

import {
  BaseDirectory,
  exists,
  mkdir,
  readDir,
  remove,
  writeTextFile,
} from "@tauri-apps/plugin-fs";
import { getDb } from "@/lib/db";

const BACKUP_DIR = "backups";
const MAX_BACKUPS = 3;

const EXPORT_TABLES = [
  "settings",
  "categories",
  "contacts",
  "accounts",
  "transactions",
  "journal_entries",
  "allocation_rules",
  "fixed_assets",
  "deductions",
  "recurring_rules",
  "invoices",
  "invoice_items",
];

interface BackupPayload {
  format: "wakerun";
  version: 1;
  created_at: string;
  auto: true;
  tables: Record<string, unknown[]>;
}

async function buildBackupJson(): Promise<string> {
  const db = await getDb();
  const tables: Record<string, unknown[]> = {};
  for (const name of EXPORT_TABLES) {
    try {
      tables[name] = await db.select<unknown[]>(`SELECT * FROM ${name}`);
    } catch {
      // テーブルが無い場合はスキップ (migration 順序の差異対策)
      tables[name] = [];
    }
  }
  const payload: BackupPayload = {
    format: "wakerun",
    version: 1,
    created_at: new Date().toISOString(),
    auto: true,
    tables,
  };
  return JSON.stringify(payload, null, 2);
}

function todayStamp(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

/**
 * 起動時に呼ぶ。同日既存の場合はスキップ、無ければ作成 + 古いものを削除。
 */
export async function runAutoBackup(): Promise<{
  created: boolean;
  filename?: string;
  error?: string;
}> {
  try {
    // BACKUP_DIR が無ければ作成
    const dirExists = await exists(BACKUP_DIR, {
      baseDir: BaseDirectory.AppData,
    });
    if (!dirExists) {
      await mkdir(BACKUP_DIR, {
        baseDir: BaseDirectory.AppData,
        recursive: true,
      });
    }

    const stamp = todayStamp();
    const filename = `${BACKUP_DIR}/wakerun-auto-${stamp}.wakerun`;

    // 同日のバックアップが既にあればスキップ
    const already = await exists(filename, {
      baseDir: BaseDirectory.AppData,
    });
    if (already) {
      return { created: false, filename };
    }

    // 現在の DB を JSON 化
    const json = await buildBackupJson();

    // 書き込み
    await writeTextFile(filename, json, {
      baseDir: BaseDirectory.AppData,
    });

    // 古いバックアップを掃除
    await cleanupOldBackups();

    return { created: true, filename };
  } catch (e) {
    return {
      created: false,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

async function cleanupOldBackups(): Promise<void> {
  try {
    const entries = await readDir(BACKUP_DIR, {
      baseDir: BaseDirectory.AppData,
    });
    const autoFiles = entries
      .filter(
        (e) =>
          e.isFile &&
          e.name.startsWith("wakerun-auto-") &&
          e.name.endsWith(".wakerun"),
      )
      .map((e) => e.name)
      .sort()
      .reverse(); // 新しいもの順

    const toDelete = autoFiles.slice(MAX_BACKUPS);
    for (const name of toDelete) {
      try {
        await remove(`${BACKUP_DIR}/${name}`, {
          baseDir: BaseDirectory.AppData,
        });
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }
}

export interface BackupFileInfo {
  name: string;
  isAuto: boolean;
}

/**
 * バックアップディレクトリ内の .wakerun ファイル一覧を返す（新しいもの順）。
 */
export async function listBackupFiles(): Promise<BackupFileInfo[]> {
  try {
    const dirExists = await exists(BACKUP_DIR, {
      baseDir: BaseDirectory.AppData,
    });
    if (!dirExists) return [];

    const entries = await readDir(BACKUP_DIR, {
      baseDir: BaseDirectory.AppData,
    });
    return entries
      .filter((e) => e.isFile && e.name.endsWith(".wakerun"))
      .map((e) => ({
        name: e.name,
        isAuto: e.name.startsWith("wakerun-auto-"),
      }))
      .sort((a, b) => b.name.localeCompare(a.name));
  } catch {
    return [];
  }
}

/**
 * 手動バックアップを即時作成する（タイムスタンプ付き）。
 */
export async function createManualBackup(): Promise<{
  filename: string;
}> {
  const dirExists = await exists(BACKUP_DIR, {
    baseDir: BaseDirectory.AppData,
  });
  if (!dirExists) {
    await mkdir(BACKUP_DIR, {
      baseDir: BaseDirectory.AppData,
      recursive: true,
    });
  }

  const now = new Date();
  const stamp =
    now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, "0") +
    String(now.getDate()).padStart(2, "0") +
    "-" +
    String(now.getHours()).padStart(2, "0") +
    String(now.getMinutes()).padStart(2, "0") +
    String(now.getSeconds()).padStart(2, "0");
  const filename = `${BACKUP_DIR}/wakerun-manual-${stamp}.wakerun`;

  const json = await buildBackupJson();
  await writeTextFile(filename, json, {
    baseDir: BaseDirectory.AppData,
  });

  return { filename };
}

