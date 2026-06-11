"use client";

import { useState, useEffect, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { UserProfile } from "@/types";

const FONT_ROUNDED = "'M PLUS Rounded 1c', sans-serif";
const FONT_KOSUGI = "'Kosugi Maru', sans-serif";

export default function ProfilePage() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [form, setForm] = useState({ profileName: "", avoid: "", cookTime: "", budget: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { loadProfiles(); }, []);

  async function loadProfiles() {
    const res = await fetch("/api/profile");
    if (res.status === 401) { router.push("/login"); return; }
    if (res.ok) setProfiles(await res.json());
  }

  function startEdit(profile: UserProfile) {
    setEditing(profile);
    setForm({
      profileName: profile.profileName,
      avoid: profile.avoid ?? "",
      cookTime: profile.cookTime !== null ? String(profile.cookTime) : "",
      budget: profile.budget !== null ? String(profile.budget) : "",
    });
    setError(""); setMessage("");
  }

  function startNew() {
    setEditing(null);
    setForm({ profileName: "", avoid: "", cookTime: "", budget: "" });
    setError(""); setMessage("");
  }

  function handleReset() {
    if (editing) startEdit(editing);
    else startNew();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(""); setMessage(""); setLoading(true);
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profileName: form.profileName,
        avoid: form.avoid || null,
        cookTime: form.cookTime ? parseInt(form.cookTime, 10) : null,
        budget: form.budget ? parseInt(form.budget, 10) : null,
      }),
    });
    setLoading(false);
    if (res.ok) {
      setMessage("保存しました");
      startNew();
      loadProfiles();
    } else {
      const data = await res.json();
      setError(data.error ?? "保存に失敗しました");
    }
  }

  async function handleDelete(profileName: string) {
    if (!confirm(`「${profileName}」を削除しますか？`)) return;
    const res = await fetch("/api/profile", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileName }),
    });
    if (res.ok) { setMessage("削除しました"); loadProfiles(); }
    else setError("削除に失敗しました");
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  const inputStyle: React.CSSProperties = {
    padding: "10px 14px",
    borderRadius: 8,
    border: "1px solid rgba(140,100,60,0.25)",
    fontSize: 16,
    fontFamily: FONT_KOSUGI,
    backgroundColor: "#fdf8f2",
    width: "100%",
    boxSizing: "border-box",
    outline: "none",
  };

  const labelStyle: React.CSSProperties = {
    textAlign: "right",
    fontWeight: "bold",
    fontSize: 18,
    color: "#4d3a37",
    fontFamily: FONT_ROUNDED,
  };

  return (
    <div style={{ minHeight: "100vh", fontFamily: FONT_ROUNDED, backgroundColor: "#fff8f3" }}>

      {/* Header */}
      <header style={{ backgroundColor: "#da8660", padding: "24px 0", position: "relative" }}>
        <i className="fa-solid fa-utensils" style={{
          position: "absolute", top: "50%", left: "5%", transform: "translateY(-50%)",
          fontSize: 48, color: "#4d3a37",
        }} />
        <h1 style={{
          textAlign: "center", color: "#4d3a37", fontSize: 38,
          fontWeight: "bold", margin: 0, fontFamily: FONT_ROUNDED,
        }}>
          Profile Setting
        </h1>
        <Link href="/" style={{
          position: "absolute", top: "50%", right: "5%", transform: "translateY(-50%)",
          display: "flex", alignItems: "center",
        }}>
          <i className="fa-solid fa-house" style={{ fontSize: 48, color: "#4d3a37" }} />
        </Link>
      </header>

      {/* Main */}
      <main style={{ padding: "40px 32px", maxWidth: 860, margin: "0 auto" }}>

        {/* Feedback messages */}
        {message && (
          <p style={{
            backgroundColor: "#ecdfd0", color: "#4d3a20",
            padding: "10px 16px", borderRadius: 8, marginBottom: 16, fontFamily: FONT_KOSUGI,
          }}>
            {message}
          </p>
        )}
        {error && (
          <p style={{
            backgroundColor: "#fde8e8", color: "#641c1c",
            padding: "10px 16px", borderRadius: 8, marginBottom: 16, fontFamily: FONT_KOSUGI,
          }}>
            {error}
          </p>
        )}

        {/* Profile List */}
        <div style={{
          backgroundColor: "#ece4de", borderRadius: 12,
          padding: "20px 24px", marginBottom: 32,
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 18, color: "#4d3a37", fontFamily: FONT_ROUNDED }}>
              プロフィール一覧
            </h2>
            <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
              <button
                onClick={startNew}
                style={{
                  fontSize: 14, color: "#fff", backgroundColor: "#da8660",
                  border: "none", borderRadius: 6, padding: "6px 16px",
                  cursor: "pointer", fontFamily: FONT_ROUNDED,
                }}
              >
                ＋ 新規作成
              </button>
              <button
                onClick={handleLogout}
                style={{ fontSize: 13, color: "#888", background: "none", border: "none", cursor: "pointer", fontFamily: FONT_KOSUGI }}
              >
                ログアウト
              </button>
            </div>
          </div>

          {profiles.length === 0 ? (
            <p style={{ color: "#999", fontFamily: FONT_KOSUGI, textAlign: "center", padding: "8px 0", fontSize: 14 }}>
              プロフィールがありません
            </p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {profiles.map((p) => (
                <li key={p.id} style={{
                  backgroundColor: "#fff8f3", borderRadius: 8,
                  padding: "10px 16px", display: "flex",
                  justifyContent: "space-between", alignItems: "center",
                }}>
                  <div>
                    <span style={{ fontWeight: "bold", color: "#4d3a37", fontFamily: FONT_ROUNDED }}>{p.profileName}</span>
                    <span style={{ fontSize: 12, color: "#888", marginLeft: 12, fontFamily: FONT_KOSUGI }}>
                      {[
                        p.avoid && `除外: ${p.avoid}`,
                        p.cookTime && `${p.cookTime}分以内`,
                        p.budget && `${p.budget.toLocaleString()}円以内`,
                      ].filter(Boolean).join(" / ") || "制限なし"}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 12, flexShrink: 0, marginLeft: 16 }}>
                    <button
                      onClick={() => startEdit(p)}
                      style={{ fontSize: 13, color: "#da8660", background: "none", border: "none", cursor: "pointer", fontFamily: FONT_KOSUGI }}
                    >
                      編集
                    </button>
                    <button
                      onClick={() => handleDelete(p.profileName)}
                      style={{ fontSize: 13, color: "#c4724f", background: "none", border: "none", cursor: "pointer", fontFamily: FONT_KOSUGI }}
                    >
                      削除
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Form Card */}
        <div style={{
          backgroundColor: "#d6bfa0",
          borderRadius: 16,
          padding: "48px 64px",
          border: "1px solid #c4a87a",
          position: "relative",
          overflow: "hidden",
        }}>
          {/* デコレーションアイコン（コーナー） */}
          <i className="fa-solid fa-utensils" style={{
            position: "absolute", top: 14, left: 18,
            fontSize: 32, color: "rgba(77,58,55,0.13)", pointerEvents: "none",
          }} />
          <i className="fa-solid fa-leaf" style={{
            position: "absolute", top: 14, right: 18,
            fontSize: 28, color: "rgba(77,58,55,0.13)", pointerEvents: "none",
          }} />
          <i className="fa-solid fa-fire" style={{
            position: "absolute", bottom: 16, left: 20,
            fontSize: 28, color: "rgba(77,58,55,0.13)", pointerEvents: "none",
          }} />
          <i className="fa-solid fa-seedling" style={{
            position: "absolute", bottom: 16, right: 20,
            fontSize: 28, color: "rgba(77,58,55,0.13)", pointerEvents: "none",
          }} />

          <h2 style={{
            textAlign: "center", color: "#4d3a37", fontSize: 20,
            marginTop: 0, marginBottom: 16, fontFamily: FONT_ROUNDED,
          }}>
            {editing ? `「${editing.profileName}」を編集` : "新規プロフィール作成"}
          </h2>

          {/* タイトル下の区切りアイコン */}
          <div style={{
            display: "flex", justifyContent: "center", gap: 18,
            marginBottom: 28, color: "rgba(77,58,55,0.4)", fontSize: 16,
          }}>
            <i className="fa-solid fa-leaf" />
            <i className="fa-solid fa-utensils" />
            <i className="fa-solid fa-leaf" style={{ transform: "scaleX(-1)" }} />
          </div>

          <form onSubmit={handleSubmit}>
            <div style={{
              display: "grid",
              gridTemplateColumns: "auto 1fr",
              gap: "28px 24px",
              alignItems: "center",
              maxWidth: 580,
              margin: "0 auto",
            }}>

              {/* Profile Name */}
              <span style={labelStyle}>プロフィール名</span>
              <input
                type="text"
                value={form.profileName}
                onChange={(e) => setForm({ ...form, profileName: e.target.value })}
                required
                maxLength={100}
                disabled={!!editing}
                placeholder="例: ダイエット中"
                style={{ ...inputStyle, backgroundColor: editing ? "#ede3d8" : "#fdf8f2", color: editing ? "#888" : "inherit" }}
              />

              {/* Avoid */}
              <span style={labelStyle}>苦手な物・アレルギー等</span>
              <input
                type="text"
                value={form.avoid}
                onChange={(e) => setForm({ ...form, avoid: e.target.value })}
                placeholder="例：ピーナッツ、エビ"
                style={inputStyle}
              />

              {/* Cook Time */}
              <span style={labelStyle}>調理時間の上限</span>
              <select
                value={form.cookTime}
                onChange={(e) => setForm({ ...form, cookTime: e.target.value })}
                style={inputStyle}
              >
                <option value="">選択してください…</option>
                <option value="15">15分</option>
                <option value="30">30分</option>
                <option value="45">45分</option>
                <option value="60">60分</option>
                <option value="90">90分</option>
                <option value="120">120分以上</option>
              </select>

              {/* Budget */}
              <span style={labelStyle}>予算</span>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <input
                  type="number"
                  value={form.budget}
                  onChange={(e) => setForm({ ...form, budget: e.target.value })}
                  min={0}
                  placeholder="1000"
                  style={{ ...inputStyle, flex: 1, width: "auto" }}
                />
                <span style={{ color: "#4d3a37", fontWeight: "bold", fontSize: 18, fontFamily: FONT_ROUNDED, whiteSpace: "nowrap" }}>
                  円
                </span>
              </div>

            </div>

            {/* Buttons */}
            <div style={{ display: "flex", justifyContent: "center", gap: 24, marginTop: 48 }}>
              <button
                type="button"
                onClick={handleReset}
                style={{
                  padding: "12px 48px",
                  backgroundColor: "#c9a060",
                  color: "#fff",
                  border: "none",
                  borderRadius: 8,
                  fontSize: 18,
                  fontWeight: "bold",
                  cursor: "pointer",
                  fontFamily: FONT_ROUNDED,
                }}
              >
                リセット
              </button>
              <button
                type="submit"
                disabled={loading}
                style={{
                  padding: "12px 48px",
                  backgroundColor: loading ? "#8a6540" : "#4d3a20",
                  color: "#fff",
                  border: "none",
                  borderRadius: 8,
                  fontSize: 18,
                  fontWeight: "bold",
                  cursor: loading ? "not-allowed" : "pointer",
                  fontFamily: FONT_ROUNDED,
                }}
              >
                {loading ? "保存中..." : "保存"}
              </button>
            </div>
          </form>
        </div>

      </main>
    </div>
  );
}
