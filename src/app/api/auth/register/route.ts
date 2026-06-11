import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { findByUsername, createUser } from "@/models/user";
import { getSession } from "@/lib/session";

const schema = z.object({
  username: z
    .string()
    .min(1, "ユーザー名を入力してください")
    .max(255, "ユーザー名は255文字以内で入力してください"),
  password: z
    .string()
    .min(8, "パスワードは8文字以上で入力してください")
    .max(255),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 }
    );
  }

  const { username, password } = parsed.data;

  const existing = await findByUsername(username);
  if (existing) {
    return NextResponse.json(
      { error: "既に存在するユーザー名です" },
      { status: 409 }
    );
  }

  try {
    const userId = await createUser(username, password);

    const session = await getSession();
    session.userId = userId;
    session.username = username;
    session.isLoggedIn = true;
    await session.save();

    return NextResponse.json({ userId, username }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "登録に失敗しました。時間をおいて再度お試しください" },
      { status: 500 }
    );
  }
}
