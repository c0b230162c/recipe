import { queryOne, execute } from "@/lib/db";
import bcrypt from "bcryptjs";

interface UserRow {
  id: number;
  username: string;
  password: string;
}

export async function findByUsername(
  username: string
): Promise<UserRow | null> {
  return queryOne<UserRow>(
    "SELECT id, username, password FROM users WHERE username = ?",
    [username]
  );
}

export async function findById(
  id: number
): Promise<{ id: number; username: string } | null> {
  return queryOne<{ id: number; username: string }>(
    "SELECT id, username FROM users WHERE id = ?",
    [id]
  );
}

export async function createUser(
  username: string,
  password: string
): Promise<number> {
  const hash = await bcrypt.hash(password, 12);
  const result = await execute(
    "INSERT INTO users (username, password) VALUES (?, ?)",
    [username, hash]
  );
  return result.insertId;
}

export async function verifyPassword(
  plaintext: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(plaintext, hash);
}
