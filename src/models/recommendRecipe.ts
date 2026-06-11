import { query, execute } from "@/lib/db";
import type { RakutenRecipe, RecommendRecipe, UserProfile } from "@/types";

// Maps user-entered avoid terms to synonyms that may appear in recipe materials
const INGREDIENT_SYNONYMS: Record<string, string[]> = {
  鶏肉: ["チキン", "鶏", "とりにく", "鶏もも", "鶏むね", "鶏ひき", "手羽", "ささみ"],
  豚肉: ["ポーク", "豚", "ぶたにく", "豚バラ", "豚ひき", "豚こま", "ロース"],
  牛肉: ["ビーフ", "牛", "ぎゅうにく", "牛バラ", "牛ひき", "ステーキ"],
  卵: ["たまご", "エッグ", "玉子", "鶏卵"],
  牛乳: ["ミルク", "乳", "バター", "チーズ", "生クリーム", "ヨーグルト", "乳製品"],
  小麦粉: ["薄力粉", "強力粉", "中力粉", "グルテン", "パン粉", "小麦"],
  魚: [
    "さかな", "魚介", "シーフード", "海鮮",
    "サーモン", "マグロ", "サバ", "アジ", "タラ",
    "タコ", "エビ", "カニ", "ホタテ", "イカ", "カツオ", "ブリ",
  ],
};

function toHalfWidth(str: string): string {
  return str.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0xfee0)
  );
}

export function normalizeAvoid(avoid: string): string[] {
  const normalized = toHalfWidth(avoid.normalize("NFKC"));
  return Array.from(
    new Set(
      normalized
        .split(/[、，,\s　]+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
    )
  );
}

function expandSynonyms(terms: string[]): string[] {
  const expanded = new Set<string>();
  for (const term of terms) {
    expanded.add(term);
    for (const s of INGREDIENT_SYNONYMS[term] ?? []) expanded.add(s);
    for (const [key, syns] of Object.entries(INGREDIENT_SYNONYMS)) {
      if (syns.includes(term)) expanded.add(key);
    }
  }
  return Array.from(expanded);
}

function containsAvoid(recipe: RakutenRecipe, avoidTerms: string[]): boolean {
  const expandedAvoid = expandSynonyms(avoidTerms);
  const materials = (recipe.material ?? []).map((m) =>
    toHalfWidth(m.normalize("NFKC"))
  );
  return expandedAvoid.some((avoid) =>
    materials.some((mat) => mat.includes(avoid))
  );
}

// "約30分" → 30, "1時間" → 60, "1時間30分" → 90
export function strToMinute(indication: string): number | null {
  const hourMatch = indication.match(/(\d+)\s*時間/);
  const minMatch = indication.match(/(\d+)\s*分/);
  if (!hourMatch && !minMatch) return null;
  const hours = hourMatch ? parseInt(hourMatch[1], 10) : 0;
  const mins = minMatch ? parseInt(minMatch[1], 10) : 0;
  return hours * 60 + mins;
}

function costStringToRank(cost: string): number {
  if (cost.includes("100円以下")) return 1;
  if (cost.includes("100円〜300円")) return 2;
  if (cost.includes("300円〜500円")) return 3;
  if (cost.includes("500円〜700円")) return 4;
  if (cost.includes("700円〜1000円")) return 5;
  if (cost.includes("1000円〜2000円")) return 6;
  if (cost.includes("2000円〜3000円")) return 7;
  if (cost.includes("3000円以上")) return 8;
  return 0;
}

// ランク → 楽天API形式の文字列（キャッシュ復元用）
const RANK_TO_COST: Record<number, string> = {
  1: "100円以下", 2: "100円〜300円", 3: "300円〜500円",
  4: "500円〜700円", 5: "700円〜1000円", 6: "1000円〜2000円",
  7: "2000円〜3000円", 8: "3000円以上",
};

function budgetToRank(budget: number): number {
  if (budget <= 100) return 1;
  if (budget <= 300) return 2;
  if (budget <= 500) return 3;
  if (budget <= 700) return 4;
  if (budget <= 1000) return 5;
  if (budget <= 2000) return 6;
  if (budget <= 3000) return 7;
  return 8;
}

export function filterRecipesByProfile(
  recipes: RakutenRecipe[],
  profile: Pick<UserProfile, "avoid" | "cookTime" | "budget">
): RakutenRecipe[] {
  const avoidTerms = profile.avoid ? normalizeAvoid(profile.avoid) : [];
  const maxRank = profile.budget ? budgetToRank(profile.budget) : null;

  return recipes
    .filter((r) => {
      if (avoidTerms.length > 0 && containsAvoid(r, avoidTerms)) return false;
      if (profile.cookTime !== null) {
        const mins = strToMinute(r.recipeIndication);
        if (mins !== null && mins > profile.cookTime) return false;
      }
      if (maxRank !== null) {
        const rank = costStringToRank(r.recipeCost);
        if (rank > maxRank) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const ma = strToMinute(a.recipeIndication) ?? Infinity;
      const mb = strToMinute(b.recipeIndication) ?? Infinity;
      return ma - mb;
    });
}

// ---- DB キャッシュ ----

interface CachedRow {
  category_id: string;
  recipe_id: string;
  title: string;
  recipe_url: string;
  image_url: string | null;
  indication_min: number | null;
  recipe_cost: number | null;
  // mysql2 は JSON カラムを自動パースして string[] で返す
  materials: string[] | null;
}

/**
 * キャッシュ済み全レシピからキーワード（タイトル・材料）で検索する。
 * API を叩かずに済むためキーワード検索の一次手段として使う。
 */
export async function searchCachedByKeyword(
  terms: string[],
  ttlMinutes = 60
): Promise<RakutenRecipe[]> {
  const rows = await query<CachedRow>(
    `SELECT category_id, recipe_id, title, recipe_url, image_url,
            indication_min, recipe_cost, materials
     FROM recommend_recipe
     WHERE TIMESTAMPDIFF(MINUTE, fetched_at, NOW()) < ?
       AND materials IS NOT NULL`,
    [ttlMinutes]
  );
  return rows
    .map(rowToRakutenRecipe)
    .filter((r) =>
      terms.some(
        (t) => r.recipeTitle.includes(t) || (r.material ?? []).some((m) => m.includes(t))
      )
    );
}

/** DBキャッシュからカテゴリのレシピを取得。新鮮でなければ null を返す */
export async function getCachedRankings(
  categoryId: string,
  ttlMinutes = 60
): Promise<RakutenRecipe[] | null> {
  const rows = await query<CachedRow>(
    `SELECT category_id, recipe_id, title, recipe_url, image_url,
            indication_min, recipe_cost, materials
     FROM recommend_recipe
     WHERE category_id = ?
       AND TIMESTAMPDIFF(MINUTE, fetched_at, NOW()) < ?`,
    [categoryId, ttlMinutes]
  );
  if (rows.length === 0) return null;
  return rows.map(rowToRakutenRecipe);
}

/** DB行を RakutenRecipe 形式に復元（フィルタリング関数で再利用可能） */
function rowToRakutenRecipe(row: CachedRow): RakutenRecipe {
  return {
    recipeId: row.recipe_id,
    recipeTitle: row.title,
    recipeUrl: row.recipe_url,
    foodImageUrl: row.image_url ?? "",
    recipeIndication:
      row.indication_min != null ? `約${row.indication_min}分` : "",
    recipeCost: row.recipe_cost != null ? (RANK_TO_COST[row.recipe_cost] ?? "") : "",
    material: Array.isArray(row.materials) ? row.materials : [],
    categoryId: row.category_id,
  };
}

/** レシピをDB に upsert（materials も保存） */
export async function upsertRecommendations(recipes: RakutenRecipe[]): Promise<void> {
  if (recipes.length === 0) return;
  for (const r of recipes) {
    const indicationMin = strToMinute(r.recipeIndication);
    const recipeCost = costStringToRank(r.recipeCost) || null;
    const materials = r.material?.length ? JSON.stringify(r.material) : null;

    await execute(
      `INSERT INTO recommend_recipe
         (category_id, recipe_id, title, recipe_url, image_url, indication_min, recipe_cost, materials)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title          = VALUES(title),
         recipe_url     = VALUES(recipe_url),
         image_url      = VALUES(image_url),
         indication_min = VALUES(indication_min),
         recipe_cost    = VALUES(recipe_cost),
         materials      = VALUES(materials),
         fetched_at     = CURRENT_TIMESTAMP`,
      [
        r.categoryId ?? "",
        r.recipeId,
        r.recipeTitle,
        r.recipeUrl,
        r.foodImageUrl || null,
        indicationMin,
        recipeCost,
        materials,
      ]
    );
  }
}

export function toRecommendRecipe(r: RakutenRecipe): RecommendRecipe {
  return {
    categoryId: r.categoryId ?? "",
    recipeId: r.recipeId,
    title: r.recipeTitle,
    recipeUrl: r.recipeUrl,
    imageUrl: r.foodImageUrl || null,
    indicationMin: strToMinute(r.recipeIndication),
    recipeCost: costStringToRank(r.recipeCost) || null,
    materials: r.material ?? [],
  };
}
