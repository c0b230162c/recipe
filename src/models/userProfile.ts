import { query, queryOne, execute } from "@/lib/db";
import type { UserProfile } from "@/types";

interface ProfileRow {
  id: number;
  user_id: number;
  profile_name: string;
  avoid: string | null;
  cook_time: number | null;
  budget: number | null;
  updated_at: string;
}

function toProfile(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    userId: row.user_id,
    profileName: row.profile_name,
    avoid: row.avoid,
    cookTime: row.cook_time,
    budget: row.budget,
    updatedAt: String(row.updated_at),
  };
}

export function normalizeProfileName(name: string): string {
  return name
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ");
}

export async function upsertProfile(
  userId: number,
  profileName: string,
  avoid: string | null,
  cookTime: number | null,
  budget: number | null
): Promise<void> {
  const name = normalizeProfileName(profileName);
  if (!name || name.length > 100) {
    throw new Error("プロフィール名は1〜100文字で入力してください");
  }
  await execute(
    `INSERT INTO user_profile (user_id, profile_name, avoid, cook_time, budget)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       avoid = VALUES(avoid),
       cook_time = VALUES(cook_time),
       budget = VALUES(budget)`,
    [userId, name, avoid ?? null, cookTime ?? null, budget ?? null]
  );
}

export async function listProfiles(userId: number): Promise<UserProfile[]> {
  const rows = await query<ProfileRow>(
    "SELECT * FROM user_profile WHERE user_id = ? ORDER BY updated_at DESC",
    [userId]
  );
  return rows.map(toProfile);
}

export async function getProfile(
  userId: number,
  profileName: string
): Promise<UserProfile | null> {
  const row = await queryOne<ProfileRow>(
    "SELECT * FROM user_profile WHERE user_id = ? AND profile_name = ?",
    [userId, profileName]
  );
  return row ? toProfile(row) : null;
}

export async function deleteProfile(
  userId: number,
  profileName: string
): Promise<void> {
  await execute(
    "DELETE FROM user_profile WHERE user_id = ? AND profile_name = ? LIMIT 1",
    [userId, profileName]
  );
}
