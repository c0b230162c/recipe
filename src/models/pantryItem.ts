import { query, execute } from "@/lib/db";
import type { PantryItem } from "@/types";

interface PantryRow {
  id: number;
  name: string;
}

async function ensureTable(): Promise<void> {
  await execute(`
    CREATE TABLE IF NOT EXISTS pantry_item (
      id         INT          NOT NULL AUTO_INCREMENT,
      user_id    INT          NOT NULL,
      name       VARCHAR(255) NOT NULL,
      created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_pantry_user_name (user_id, name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  // 旧バージョンで誤って追加した FK 制約を除去（INSERT 失敗の原因）
  try {
    await execute(`ALTER TABLE pantry_item DROP FOREIGN KEY fk_pantry_user`);
    console.log("[pantry] FK constraint fk_pantry_user removed");
  } catch {
    // FK が存在しない場合は正常（無視）
  }
}

export async function getPantryItems(userId: number): Promise<PantryItem[]> {
  await ensureTable();
  const rows = await query<PantryRow>(
    `SELECT id, name FROM pantry_item WHERE user_id = ? ORDER BY created_at ASC`,
    [userId]
  );
  return rows.map((r) => ({ id: r.id, name: r.name }));
}

export async function addPantryItem(
  userId: number,
  name: string
): Promise<{ affectedRows: number }> {
  await ensureTable();
  // INSERT IGNORE → 通常INSERT + 重複は明示的に無視
  try {
    const result = await execute(
      `INSERT INTO pantry_item (user_id, name) VALUES (?, ?)`,
      [userId, name.trim()]
    );
    return { affectedRows: result.affectedRows };
  } catch (e: unknown) {
    // 重複キーエラー (ER_DUP_ENTRY) は正常ケース
    if (
      typeof e === "object" &&
      e !== null &&
      "code" in e &&
      (e as { code: string }).code === "ER_DUP_ENTRY"
    ) {
      return { affectedRows: 0 };
    }
    throw e;
  }
}

export async function removePantryItem(userId: number, name: string): Promise<void> {
  await ensureTable();
  await execute(
    `DELETE FROM pantry_item WHERE user_id = ? AND name = ?`,
    [userId, name]
  );
}
