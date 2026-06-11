"use client";

import { useState, useEffect, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PantryItem } from "@/types";

const FONT_ROUNDED = "'M PLUS Rounded 1c', sans-serif";
const FONT_KOSUGI = "'Kosugi Maru', sans-serif";

export default function PantryPage() {
  const router = useRouter();
  const [items, setItems] = useState<PantryItem[]>([]);
  const [input, setInput] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { loadItems().catch(() => {}); }, []);

  async function loadItems() {
    try {
      const res = await fetch("/api/pantry", { cache: "no-store" });
      console.log("[pantry page] loadItems status=", res.status);
      if (res.status === 401) { router.push("/login"); return; }
      if (res.ok) {
        const data = await res.json();
        console.log("[pantry page] loadItems data=", data);
        setItems(data);
      } else {
        const err = await res.json().catch(() => ({}));
        console.error("[pantry page] loadItems error response=", err);
      }
    } catch (e) {
      console.error("[pantry page] loadItems exception=", e);
    }
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setError(""); setMessage("");
    setLoading(true);
    const res = await fetch("/api/pantry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: input.trim() }),
    });
    setLoading(false);
    const resBody = await res.json().catch(() => ({}));
    console.log("[pantry page] handleAdd status=", res.status, "body=", resBody);
    if (res.ok) {
      if ((resBody as { affectedRows?: number }).affectedRows === 0) {
        console.warn("[pantry page] handleAdd: affectedRows=0 (重複またはFK制約違反の可能性)");
      }
      setMessage(`「${input.trim()}」を追加しました`);
      setInput("");
      await loadItems();
    } else {
      console.error("[pantry page] handleAdd error=", resBody);
      setError((resBody as { error?: string }).error ?? "追加に失敗しました");
    }
  }

  async function handleRemove(name: string) {
    setError(""); setMessage("");
    const res = await fetch("/api/pantry", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) {
      setMessage(`「${name}」を削除しました`);
      await loadItems();
    } else {
      setError("削除に失敗しました");
    }
  }

  return (
    <div style={{ minHeight: "100vh", fontFamily: FONT_ROUNDED, backgroundColor: "#fff8f3" }}>

      {/* Header */}
      <header style={{ backgroundColor: "#da8660", padding: "24px 0", position: "relative" }}>
        <i className="fa-solid fa-bag-shopping" style={{
          position: "absolute", top: "50%", left: "5%", transform: "translateY(-50%)",
          fontSize: 48, color: "#4d3a37",
        }} />
        <h1 style={{
          textAlign: "center", color: "#4d3a37", fontSize: 38,
          fontWeight: "bold", margin: 0, fontFamily: FONT_ROUNDED,
        }}>
          My Pantry
        </h1>
        <Link href="/" style={{
          position: "absolute", top: "50%", right: "5%", transform: "translateY(-50%)",
          display: "flex", alignItems: "center",
        }}>
          <i className="fa-solid fa-house" style={{ fontSize: 48, color: "#4d3a37" }} />
        </Link>
      </header>

      {/* Main */}
      <main style={{ padding: "40px 32px", maxWidth: 700, margin: "0 auto" }}>

        <p style={{ color: "#a38070", fontFamily: FONT_KOSUGI, fontSize: 14, marginTop: 0, marginBottom: 24 }}>
          登録したアイテムはショッピングリストに追加されません。よく使う調味料や常備食材を登録しましょう。
        </p>

        {/* フィードバック */}
        {message && (
          <p style={{
            backgroundColor: "#ecdfd0", color: "#4d3a20",
            padding: "10px 16px", borderRadius: 8, marginBottom: 16, fontFamily: FONT_KOSUGI, fontSize: 14,
          }}>
            {message}
          </p>
        )}
        {error && (
          <p style={{
            backgroundColor: "#fde8e8", color: "#641c1c",
            padding: "10px 16px", borderRadius: 8, marginBottom: 16, fontFamily: FONT_KOSUGI, fontSize: 14,
          }}>
            {error}
          </p>
        )}

        {/* 追加フォーム */}
        <form onSubmit={handleAdd} style={{ display: "flex", gap: 10, marginBottom: 28 }}>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="例: 醤油、砂糖、塩"
            style={{
              flex: 1,
              padding: "11px 16px",
              border: "1px solid #d4b898",
              borderRadius: 8,
              fontSize: 15,
              fontFamily: FONT_KOSUGI,
              backgroundColor: "#fdf8f2",
              outline: "none",
            }}
            onFocus={(e) => { e.currentTarget.style.borderColor = "#da8660"; }}
            onBlur={(e) => { e.currentTarget.style.borderColor = "#d4b898"; }}
          />
          <button
            type="submit"
            disabled={loading}
            style={{
              padding: "11px 24px",
              backgroundColor: "#da8660",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              fontSize: 15,
              fontWeight: "bold",
              cursor: loading ? "not-allowed" : "pointer",
              fontFamily: FONT_ROUNDED,
              whiteSpace: "nowrap",
            }}
            onMouseEnter={(e) => { if (!loading) e.currentTarget.style.backgroundColor = "#c4724f"; }}
            onMouseLeave={(e) => { if (!loading) e.currentTarget.style.backgroundColor = "#da8660"; }}
          >
            ＋ 追加
          </button>
        </form>

        {/* アイテム一覧 */}
        <div style={{
          backgroundColor: "#d6bfa0",
          borderRadius: 16,
          padding: "32px 40px",
          border: "1px solid #c4a87a",
          position: "relative",
          overflow: "hidden",
        }}>
          {/* コーナーデコレーション */}
          <i className="fa-solid fa-bag-shopping" style={{
            position: "absolute", top: 12, left: 16,
            fontSize: 28, color: "rgba(77,58,55,0.13)", pointerEvents: "none",
          }} />
          <i className="fa-solid fa-leaf" style={{
            position: "absolute", top: 12, right: 16,
            fontSize: 24, color: "rgba(77,58,55,0.13)", pointerEvents: "none",
          }} />

          <h2 style={{
            margin: "0 0 20px", color: "#4d3a37", fontSize: 18,
            fontFamily: FONT_ROUNDED, textAlign: "center",
          }}>
            登録済みアイテム
          </h2>

          {items.length === 0 ? (
            <p style={{
              color: "rgba(77,58,55,0.5)", fontFamily: FONT_KOSUGI,
              textAlign: "center", padding: "20px 0", fontSize: 14,
            }}>
              まだアイテムがありません
            </p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {items.map((item) => (
                <li key={item.id} style={{
                  backgroundColor: "#fdf8f2",
                  borderRadius: 8,
                  padding: "10px 16px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}>
                  <span style={{ fontFamily: FONT_KOSUGI, fontSize: 15, color: "#4d3a37" }}>
                    <i className="fa-solid fa-check" style={{ color: "#da8660", marginRight: 10, fontSize: 13 }} />
                    {item.name}
                  </span>
                  <button
                    onClick={() => handleRemove(item.name)}
                    style={{
                      fontSize: 12, color: "#c4724f",
                      background: "none", border: "none",
                      cursor: "pointer", fontFamily: FONT_KOSUGI,
                      flexShrink: 0,
                    }}
                  >
                    削除
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
}
