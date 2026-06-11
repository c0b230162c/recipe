import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import {
  listProfiles,
  getProfile,
  upsertProfile,
  deleteProfile,
} from "@/models/userProfile";

function unauthorized() {
  return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
}

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) return unauthorized();

  const { searchParams } = new URL(request.url);
  const profileName = searchParams.get("name");

  if (profileName) {
    const profile = await getProfile(session.userId, profileName);
    if (!profile) {
      return NextResponse.json(
        { error: "プロフィールが見つかりません" },
        { status: 404 }
      );
    }
    return NextResponse.json(profile);
  }

  const profiles = await listProfiles(session.userId);
  return NextResponse.json(profiles);
}

const upsertSchema = z.object({
  profileName: z.string().min(1).max(100),
  avoid: z.string().nullable().optional(),
  cookTime: z.number().int().nonnegative().nullable().optional(),
  budget: z.number().int().nonnegative().nullable().optional(),
});

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const parsed = upsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 }
    );
  }

  const { profileName, avoid, cookTime, budget } = parsed.data;

  try {
    await upsertProfile(
      session.userId,
      profileName,
      avoid ?? null,
      cookTime ?? null,
      budget ?? null
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "保存に失敗しました";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

const deleteSchema = z.object({
  profileName: z.string().min(1),
});

export async function DELETE(request: NextRequest) {
  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 }
    );
  }

  await deleteProfile(session.userId, parsed.data.profileName);
  return NextResponse.json({ ok: true });
}
