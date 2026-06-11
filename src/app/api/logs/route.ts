import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { execute } from "@/lib/db";

export async function POST(request: NextRequest) {
  const session = await getSession();

  // admin はログ収集しない。test のみ収集。未ログインも無視。
  if (!session.isLoggedIn || !session.userId || session.username !== "test") {
    return NextResponse.json({ ok: false }, { status: 200 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const {
    eventType,
    pagePath,
    componentName,
    xCoord,
    yCoord,
    scrollY,
    viewportWidth,
    viewportHeight,
    metadata,
    sessionId,
  } = body;

  try {
    await execute(
      `INSERT INTO user_logs
         (user_id, session_id, event_type, page_path, component_name,
          x_coord, y_coord, scroll_y, viewport_width, viewport_height, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        session.userId,
        sessionId ?? null,
        eventType ?? "unknown",
        pagePath ?? "/",
        componentName ?? null,
        xCoord ?? null,
        yCoord ?? null,
        scrollY ?? null,
        viewportWidth ?? null,
        viewportHeight ?? null,
        metadata ? JSON.stringify(metadata) : null,
      ]
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("log insert error:", e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
