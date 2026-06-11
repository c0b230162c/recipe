import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getPantryItems, addPantryItem, removePantryItem } from "@/models/pantryItem";
import { findById } from "@/models/user";
import { z } from "zod";

// セッションの userId が DB に実在するか検証（古いクッキー対策）
async function resolveUserId(
  session: Awaited<ReturnType<typeof getSession>>
): Promise<number | null> {
  if (!session.isLoggedIn || !session.userId) return null;
  const user = await findById(session.userId);
  if (!user) {
    console.warn("[pantry] userId=", session.userId, "は DB に存在しません（古いセッション）");
    return null;
  }
  return user.id;
}

export async function GET() {
  try {
    const session = await getSession();
    const userId = await resolveUserId(session);
    console.log("[pantry GET] resolvedUserId=", userId);
    if (!userId) {
      return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
    }
    const items = await getPantryItems(userId);
    console.log("[pantry GET] items=", items);
    return NextResponse.json(items);
  } catch (e) {
    console.error("[pantry GET] error:", e);
    return NextResponse.json({ error: "取得に失敗しました", detail: String(e) }, { status: 500 });
  }
}

const bodySchema = z.object({ name: z.string().min(1).max(255) });

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    const userId = await resolveUserId(session);
    console.log("[pantry POST] resolvedUserId=", userId);
    if (!userId) {
      return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
    }
    const body = await request.json();
    console.log("[pantry POST] body=", body);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "名前を入力してください" }, { status: 400 });
    }
    const { affectedRows } = await addPantryItem(userId, parsed.data.name);
    console.log("[pantry POST] affectedRows=", affectedRows);
    return NextResponse.json({ ok: true, affectedRows });
  } catch (e) {
    console.error("[pantry POST] error:", e);
    return NextResponse.json({ error: "追加に失敗しました", detail: String(e) }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession();
    const userId = await resolveUserId(session);
    if (!userId) {
      return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
    }
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "名前を入力してください" }, { status: 400 });
    }
    await removePantryItem(userId, parsed.data.name);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[pantry DELETE] error:", e);
    return NextResponse.json({ error: "削除に失敗しました", detail: String(e) }, { status: 500 });
  }
}
