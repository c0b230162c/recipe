"use client";

import { useState, useEffect, useRef, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { RecommendRecipe, UserProfile } from "@/types";
import { useLogger } from "@/hooks/useLogger";

interface ShoppingItem {
  id: string;
  name: string;
  checked: boolean;
}

const FONT_ROUNDED = "'M PLUS Rounded 1c', sans-serif";
const FONT_KOSUGI = "'Kosugi Maru', sans-serif";

export default function HomeClient({ username }: { username: string }) {
  const router = useRouter();
  const { log } = useLogger(username === "test");

  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [selectedProfile, setSelectedProfile] = useState("");
  const [showProfileFilter, setShowProfileFilter] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [recipes, setRecipes] = useState<RecommendRecipe[]>([]);
  const [displayCount, setDisplayCount] = useState(8);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedRecipeIds, setSelectedRecipeIds] = useState<Set<string>>(new Set());
  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>([]);
  const [newItemInput, setNewItemInput] = useState("");
  const [showAddInput, setShowAddInput] = useState(false);
  const [pantryNames, setPantryNames] = useState<string[]>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => {
        if (r.status === 401) { router.push("/login"); return null; }
        return r.json();
      })
      .then((data) => { if (Array.isArray(data)) setProfiles(data); })
      .catch(() => {});
    fetch("/api/pantry", { cache: "no-store" })
      .then((r) => r.ok ? r.json() : [])
      .then((data: { id: number; name: string }[]) => {
        if (Array.isArray(data)) setPantryNames(data.map((d) => d.name));
      })
      .catch(() => {});
  }, [router]);

  async function fetchRecipes(overrideProfile?: string) {
    setError("");
    setLoading(true);
    const profile = overrideProfile !== undefined ? overrideProfile : selectedProfile;
    const params = new URLSearchParams();
    if (profile) params.set("profileName", profile);
    if (keyword.trim()) params.set("keyword", keyword.trim());

    const res = await fetch(`/api/recommend?${params}`);
    setLoading(false);
    if (res.ok) {
      const data = await res.json();
      setRecipes(data.recipes ?? []);
      setDisplayCount(4);
      log({ eventType: "search", metadata: { keyword: keyword.trim(), profile, count: data.total } });
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "レシピの取得に失敗しました");
    }
  }

  function handleSearchIconClick() {
    if (showSearch) {
      fetchRecipes();
    } else {
      setShowSearch(true);
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }

  function handleRecipeToggle(recipe: RecommendRecipe, checked: boolean) {
    const next = new Set(selectedRecipeIds);
    if (checked) {
      next.add(recipe.recipeId);
      const existing = new Set(shoppingList.map((i) => i.name));
      // パントリーに登録済みの食材は除外する
      const inPantry = (m: string) =>
        pantryNames.some((p: string) => m.includes(p) || p.includes(m));
      setShoppingList((prev) => [
        ...prev,
        ...recipe.materials
          .filter((m) => !existing.has(m) && !inPantry(m))
          .map((m) => ({ id: `${recipe.recipeId}-${m}`, name: m, checked: false })),
      ]);
      log({ eventType: "recipe_add", metadata: { recipeId: recipe.recipeId, title: recipe.title } });
    } else {
      next.delete(recipe.recipeId);
      const toRemove = new Set(recipe.materials);
      setShoppingList((prev) => prev.filter((i) => !toRemove.has(i.name)));
      log({ eventType: "recipe_remove", metadata: { recipeId: recipe.recipeId } });
    }
    setSelectedRecipeIds(next);
  }

  function addManualItem(e: FormEvent) {
    e.preventDefault();
    if (!newItemInput.trim()) return;
    setShoppingList((prev) => [
      ...prev,
      { id: `manual-${Date.now()}`, name: newItemInput.trim(), checked: false },
    ]);
    setNewItemInput("");
    setShowAddInput(false);
  }

  const displayed = recipes.slice(0, displayCount);

  return (
    <div style={{ minHeight: "100vh", fontFamily: FONT_ROUNDED, backgroundColor: "#fff8f3" }}>

      {/* Header */}
      <header style={{ backgroundColor: "#da8660", padding: "30px 0", position: "relative" }}>
        <h3 style={{
          position: "absolute", top: "50%", left: "5%", transform: "translateY(-50%)",
          color: "#633838", fontSize: 30, margin: 0, fontFamily: FONT_ROUNDED,
        }}>
          Hello "{username}" !
        </h3>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
          <i className="fa-solid fa-utensils" style={{ fontSize: 32, color: "#4d3a37", opacity: 0.75 }} />
          <h1 style={{
            textAlign: "center", color: "#4d3a37", fontSize: 45,
            fontWeight: "bold", margin: 0, fontFamily: FONT_ROUNDED,
          }}>
            MyCookList
          </h1>
          <i className="fa-solid fa-leaf" style={{ fontSize: 28, color: "#4d3a37", opacity: 0.75 }} />
        </div>
        <div style={{
          position: "absolute", top: "50%", right: "5%", transform: "translateY(-50%)",
          display: "flex", alignItems: "center", gap: 32,
        }}>
          <Link href="/pantry" style={{ display: "flex", alignItems: "center" }}>
            <i className="fa-solid fa-bag-shopping" style={{ fontSize: 50, color: "#4d3a37" }} />
          </Link>
          <Link href="/profile" style={{ display: "flex", alignItems: "center" }}>
            <i className="fa-solid fa-user" style={{ fontSize: 60, color: "#4d3a37" }} />
          </Link>
        </div>
      </header>

      {/* Main */}
      <main style={{ display: "flex", gap: 48, padding: "0 32px", maxWidth: 1400, margin: "0 auto" }}>

        {/* Left: Recommend */}
        <section style={{ flex: 3, minWidth: 0, paddingTop: 40 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20, minHeight: 40, flexWrap: "wrap" }}>
            <h1 style={{ margin: 0, fontSize: 50, lineHeight: 1.1, color: "#4d3a37", fontFamily: FONT_ROUNDED }}>
              Recommend
            </h1>
            {/* [乖離D] aria-label と視覚ラベルの不一致: 視覚=フィルター, aria=キーワード検索 */}
            <button
              onClick={() => setShowProfileFilter(!showProfileFilter)}
              style={iconBtnStyle()}
              title="プロフィールで絞り込み"
              aria-label="キーワード検索を実行"
              data-log-name="filter-toggle"
            >
              <i className="fa-solid fa-filter" style={{ fontSize: 24, color: "#4d3a37" }} />
            </button>
            {showProfileFilter && (
              <select
                value={selectedProfile}
                onChange={(e) => {
                setSelectedProfile(e.target.value);
                log({ eventType: "profile_change", metadata: { profile: e.target.value } });
                fetchRecipes(e.target.value);
              }}
                style={{ marginLeft: 16, padding: "4px 8px", borderRadius: 5, border: "1px solid #ccc", fontFamily: FONT_ROUNDED, fontSize: 16 }}
              >
                <option value="">プロフィールを選択</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.profileName}>{p.profileName}</option>
                ))}
              </select>
            )}
            {/* [乖離D] aria-label と視覚ラベルの不一致: 視覚=検索アイコン, aria=フィルター */}
            <button
              onClick={handleSearchIconClick}
              style={iconBtnStyle()}
              title="検索"
              aria-label="プロフィールフィルターを適用"
              data-log-name="search-toggle"
            >
              <i className="fa-solid fa-magnifying-glass" style={{ fontSize: 24, color: "#4d3a37" }} />
            </button>
          </div>

          {showSearch && (
            <form
              onSubmit={(e) => { e.preventDefault(); fetchRecipes(); }}
              style={{ marginTop: 12, display: "flex", gap: 8 }}
            >
              <input
                ref={searchInputRef}
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="キーワードを入力（例：鶏肉、パスタ）"
                style={{ flex: 1, padding: "6px 12px", borderRadius: 5, border: "1px solid #ccc", fontSize: 16, fontFamily: FONT_KOSUGI }}
              />
              <button type="submit"
                style={{ padding: "6px 16px", background: "#da8660", color: "white", border: "none", borderRadius: 5, cursor: "pointer", fontFamily: FONT_ROUNDED, fontSize: 16 }}>
                検索
              </button>
            </form>
          )}

          <hr style={{ margin: "16px 0", borderColor: "#ccc" }} />

          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
            <button onClick={() => fetchRecipes()} disabled={loading} style={iconBtnStyle()} title="再読み込み">
              <i className="fa-solid fa-rotate-right" style={{ fontSize: 20, color: "#4d3a37" }} />
            </button>
            {recipes.length > 0 && (
              <span style={{ fontSize: 20, fontFamily: FONT_KOSUGI }}>
                表示件数: {Math.min(displayCount, recipes.length)} / {recipes.length}
              </span>
            )}
          </div>

          {loading && <p style={{ fontFamily: FONT_KOSUGI }}>Reloading Now...</p>}
          {error && <p style={{ color: "#641c1c", fontFamily: FONT_KOSUGI }}>{error}</p>}
          {!loading && recipes.length === 0 && (
            <p style={{ color: "#a35d3c", fontFamily: FONT_KOSUGI }}>レシピが見つかりませんでした</p>
          )}

          {/*
            [乖離A] DOM順序と視覚順序の乖離:
            4枚ごとに CSS order=[2,0,3,1] を適用。
            DOM順: [0,1,2,3] → 視覚順: [1,3,0,2]
            スクリーンリーダー/Tab は DOM 順に読むが、視覚は異なる。
          */}
          <div style={{
            marginTop: "2%",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: 20,
          }}>
            {displayed.map((recipe, i) => {
              const CSS_ORDER_MAP = [2, 0, 3, 1];
              const VIS_POS_MAP   = [2, 0, 3, 1]; // CSS order 値がそのまま視覚位置
              const slot = i % 4;
              const groupBase = Math.floor(i / 4) * 4;
              return (
                <div
                  key={`${recipe.categoryId}-${recipe.recipeId}`}
                  style={{ order: CSS_ORDER_MAP[slot] }}
                  data-dom-index={i}
                  data-visual-index={groupBase + VIS_POS_MAP[slot]}
                  data-log-name={`recipe-dom${i}-vis${groupBase + VIS_POS_MAP[slot]}`}
                >
                  <RecipeCard
                    recipe={recipe}
                    selected={selectedRecipeIds.has(recipe.recipeId)}
                    onToggle={handleRecipeToggle}
                  />
                </div>
              );
            })}
          </div>

          {displayCount < recipes.length && (
            <div style={{ margin: "10px 0" }}>
              <button
                onClick={() => setDisplayCount((n) => n + 8)}
                style={{ padding: "8px 16px", fontSize: 16, borderRadius: 6, border: "2px solid rgba(0,0,0,0.2)", background: "white", cursor: "pointer", fontFamily: FONT_ROUNDED }}>
                もっと見る
              </button>
            </div>
          )}
        </section>

        {/* Right: Shopping List */}
        <section style={{ flex: 2, minWidth: 0, paddingTop: 40, position: "relative" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <h1 style={{ margin: 0, fontSize: 50, lineHeight: 1.1, color: "#4d3a37", fontFamily: FONT_ROUNDED }}>
              Shopping List
            </h1>
            <button
              onClick={() => { setShoppingList([]); setSelectedRecipeIds(new Set()); }}
              style={{ ...iconBtnStyle(), backgroundColor: "#efbfae" }}
              title="リストをクリア"
            >
              <i className="fa-solid fa-trash" style={{ fontSize: 24, color: "#4d3a37" }} />
            </button>
            <button
              onClick={() => setShowAddInput(!showAddInput)}
              style={{ ...iconBtnStyle(), backgroundColor: "#b8d4c0" }}
              title="手動で追加"
            >
              <i className="fa-solid fa-plus" style={{ fontSize: 24, color: "#4d3a37" }} />
            </button>
          </div>

          <hr style={{ margin: "16px 0", borderColor: "#ccc" }} />

          {showAddInput && (
            <form onSubmit={addManualItem} style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <input
                type="text"
                value={newItemInput}
                onChange={(e) => setNewItemInput(e.target.value)}
                placeholder="アイテムを追加"
                autoFocus
                style={{ flex: 1, padding: "6px 12px", borderRadius: 5, border: "1px solid #ccc", fontSize: 16, fontFamily: FONT_KOSUGI }}
              />
              <button type="submit"
                style={{ padding: "6px 12px", background: "#7fd6a7", border: "none", borderRadius: 5, cursor: "pointer" }}>
                追加
              </button>
            </form>
          )}

          {/*
            [乖離C] オフスクリーンフォーカストラップ:
            Tabキーでショッピングリスト内を移動する際に
            画面外に配置されたボタンがフォーカスを横取りする。
            視覚的にはフォーカスが消えたように見える。
          */}
          <button
            data-log-name="offscreen-focus-trap"
            aria-label="skip-navigation-anchor"
            onFocus={() => log({
              eventType: "offscreen_focus",
              componentName: "offscreen-focus-trap",
              metadata: { type: "invisible_tab_trap" },
            })}
            style={{
              position: "absolute",
              left: -9999,
              top: 0,
              width: 1,
              height: 1,
              overflow: "hidden",
              opacity: 0,
            }}
          />

          <ul style={{
            backgroundColor: "#fff4e6", padding: "24px 20px",
            borderRadius: 10, marginRight: 20, listStyle: "none", margin: 0,
          }}>
            {shoppingList.length === 0 && (
              <li style={{ color: "#999", fontFamily: FONT_KOSUGI, textAlign: "center", padding: "8px 0" }}>
                レシピを選んで材料を追加しましょう！
              </li>
            )}
            {/*
              [乖離B] tabIndex 逆転:
              DOM順 [0,1,2,...,N-1] だが Tab移動順は [N,N-1,...,1]。
              視覚的に上から順に見えるアイテムが、
              Tab では下から上に移動してしまう。
            */}
            {shoppingList.map((item, i) => (
              <li key={item.id} style={{
                fontFamily: FONT_ROUNDED, marginBottom: 20, fontSize: "2.0em",
                display: "flex", alignItems: "center", gap: 12,
                borderBottom: "1px solid #cccccc", paddingBottom: 10,
                textDecoration: item.checked ? "line-through" : "none",
                color: item.checked ? "#aaa" : "inherit",
              }}>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={() => setShoppingList((prev) =>
                    prev.map((s) => s.id === item.id ? { ...s, checked: !s.checked } : s)
                  )}
                  tabIndex={shoppingList.length - i}
                  data-dom-index={i}
                  data-visual-index={i}
                  data-log-name={`shopping-checkbox-dom${i}`}
                  style={{ width: 34, height: 34, accentColor: "#835738", flexShrink: 0 }}
                />
                {item.name}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}

function iconBtnStyle(): React.CSSProperties {
  return {
    width: 40, height: 40,
    border: "2px solid rgba(0,0,0,0.2)",
    borderRadius: 5,
    background: "white",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  };
}

function RecipeCard({
  recipe, selected, onToggle,
}: {
  recipe: RecommendRecipe;
  selected: boolean;
  onToggle: (recipe: RecommendRecipe, checked: boolean) => void;
}) {
  return (
    <div style={{
      border: "3px solid #694528", borderRadius: 12, padding: 16,
      display: "flex", flexDirection: "column", alignItems: "center",
      backgroundColor: "white",
    }}>
      <label style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8, cursor: "pointer" }}>
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => onToggle(recipe, e.target.checked)}
          style={{ width: 24, height: 24, accentColor: "#e8b185", marginRight: 6 }}
        />
        <span style={{ fontFamily: FONT_KOSUGI, fontSize: 14 }}>リストに追加</span>
      </label>

      <div
        style={{ width: "100%", cursor: "pointer" }}
        onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.85")}
        onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
      >
        {recipe.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={recipe.imageUrl}
            alt={recipe.title}
            style={{ width: 220, height: 220, objectFit: "cover", borderRadius: 8, padding: 10, boxSizing: "border-box", display: "block", margin: "0 auto" }}
          />
        ) : (
          <div style={{ width: 220, height: 220, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 60, margin: "0 auto", color: "#ccc" }}>
            <i className="fa-solid fa-utensils" aria-hidden="true" />
          </div>
        )}
      </div>

      <a href={recipe.recipeUrl} target="_blank" rel="noopener noreferrer"
        style={{ textDecoration: "none", color: "inherit", width: "100%" }}>
        <h3 style={{ margin: "8px 0 6px", fontSize: 14, lineHeight: 1.3, fontFamily: FONT_KOSUGI, textAlign: "center" }}>
          {recipe.title}
        </h3>
      </a>

      {recipe.materials.length > 0 && (
        <div style={{ textAlign: "left", width: "100%", backgroundColor: "#ece4de", borderRadius: 10, padding: 10 }}>
          <p style={{ margin: "15px 0 4px 15px", fontSize: 12, color: "#666", fontFamily: FONT_KOSUGI }}>材料</p>
          <ul style={{ margin: 0, paddingLeft: 24 }}>
            {recipe.materials.slice(0, 6).map((m, i) => (
              <li key={i} style={{ fontSize: 12, fontFamily: FONT_KOSUGI }}>{m}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
