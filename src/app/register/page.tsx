"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const FONT_ROUNDED = "'M PLUS Rounded 1c', sans-serif";
const FONT_KOSUGI = "'Kosugi Maru', sans-serif";

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (password !== confirm) {
      setError("パスワードが一致しません");
      return;
    }

    setLoading(true);

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    setLoading(false);

    if (res.ok) {
      router.push("/");
      router.refresh();
    } else {
      const data = await res.json();
      setError(data.error ?? "登録に失敗しました");
    }
  }

  function focusInput(e: React.FocusEvent<HTMLInputElement>) {
    e.currentTarget.style.borderColor = "#da8660";
    e.currentTarget.style.boxShadow = "0 0 0 2px rgba(218,134,96,0.2)";
  }
  function blurInput(e: React.FocusEvent<HTMLInputElement>) {
    e.currentTarget.style.borderColor = "#d4b898";
    e.currentTarget.style.boxShadow = "none";
  }

  const inputStyle: React.CSSProperties = {
    width: "100%",
    border: "1px solid #d4b898",
    borderRadius: 6,
    padding: "12px 16px",
    fontSize: 15,
    fontFamily: FONT_KOSUGI,
    boxSizing: "border-box",
    outline: "none",
    backgroundColor: "#fdf8f2",
    transition: "border-color 0.15s, box-shadow 0.15s",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 14,
    fontWeight: "bold",
    color: "#4d3a37",
    marginBottom: 6,
    fontFamily: FONT_KOSUGI,
  };

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 16,
      backgroundColor: "#fff8f3",
      fontFamily: FONT_ROUNDED,
    }}>
      <div style={{
        backgroundColor: "#ffffff",
        borderRadius: 0,
        boxShadow: "0 8px 32px rgba(120,80,50,0.13)",
        width: "100%",
        maxWidth: 460,
        overflow: "hidden",
      }}>
        {/* カード上部のアクセントバー */}
        <div style={{ backgroundColor: "#da8660", height: 6 }} />

        <div style={{ padding: "44px 48px" }}>
          {/* タイトル */}
          <div style={{ textAlign: "center", marginBottom: 32 }}>
            <i className="fa-solid fa-utensils" style={{ fontSize: 36, color: "#da8660", marginBottom: 10, display: "block" }} />
            <h1 style={{
              fontSize: 28,
              fontWeight: "bold",
              color: "#4d3a37",
              margin: "0 0 6px",
              fontFamily: FONT_ROUNDED,
            }}>
              MyCookList
            </h1>
            <p style={{ color: "#a38070", fontSize: 13, margin: 0, fontFamily: FONT_KOSUGI }}>
              新規アカウント登録
            </p>
          </div>

          {error && (
            <p style={{
              backgroundColor: "#fde8e8",
              color: "#641c1c",
              fontSize: 13,
              borderRadius: 4,
              padding: "10px 14px",
              marginBottom: 20,
              fontFamily: FONT_KOSUGI,
            }}>
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div>
              <label style={labelStyle}>ユーザー名</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                maxLength={255}
                placeholder="ユーザー名を入力"
                style={inputStyle}
                onFocus={focusInput}
                onBlur={blurInput}
              />
            </div>

            <div>
              <label style={labelStyle}>
                パスワード{" "}
                <span style={{ fontSize: 12, color: "#a38070", fontWeight: "normal" }}>（8文字以上）</span>
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                placeholder="パスワードを入力"
                style={inputStyle}
                onFocus={focusInput}
                onBlur={blurInput}
              />
            </div>

            <div>
              <label style={labelStyle}>パスワード（確認）</label>
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                minLength={8}
                placeholder="パスワードを再入力"
                style={inputStyle}
                onFocus={focusInput}
                onBlur={blurInput}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                width: "100%",
                backgroundColor: loading ? "#eba07a" : "#da8660",
                color: "#fff",
                fontWeight: "bold",
                padding: "13px",
                border: "none",
                borderRadius: 0,
                fontSize: 16,
                cursor: loading ? "not-allowed" : "pointer",
                fontFamily: FONT_ROUNDED,
                marginTop: 4,
                transition: "background-color 0.15s",
              }}
              onMouseEnter={(e) => { if (!loading) e.currentTarget.style.backgroundColor = "#c4724f"; }}
              onMouseLeave={(e) => { if (!loading) e.currentTarget.style.backgroundColor = "#da8660"; }}
            >
              {loading ? "登録中..." : "アカウント作成"}
            </button>
          </form>

          <p style={{
            textAlign: "center",
            fontSize: 13,
            color: "#a38070",
            marginTop: 24,
            marginBottom: 0,
            fontFamily: FONT_KOSUGI,
          }}>
            アカウントをお持ちの方は{" "}
            <Link href="/login" style={{ color: "#da8660", fontWeight: "bold", textDecoration: "none" }}>
              ログイン
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
