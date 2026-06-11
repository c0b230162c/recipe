import type { RakutenRecipe } from "@/types";

const BASE_URL = "https://openapi.rakuten.co.jp/recipems/api/Recipe";
const APP_ID = process.env.RAKUTEN_APP_ID;
const ACCESS_KEY = process.env.RAKUTEN_ACCESS_KEY;

type NextFetchInit = RequestInit & {
  next?: { revalidate?: number | false; tags?: string[] };
};

function authParams(): string {
  return `format=json&applicationId=${APP_ID}&accessKey=${ACCESS_KEY}`;
}

// ---- カテゴリ一覧のメモリキャッシュ（24時間 TTL） ----
interface CategoryListCache {
  data: CategoryListResult;
  expiresAt: number;
}
type CategoryListResult = {
  large: RakutenCategory[];
  medium: RakutenCategory[];
  small: RakutenCategory[];
};
let _categoryCache: CategoryListCache | null = null;
const CATEGORY_CACHE_TTL = 24 * 60 * 60 * 1000;

interface RakutenCategory {
  categoryId: string;
  categoryName: string;
  categoryUrl: string;
  parentCategoryId?: string;
}

interface CategoryListResponse {
  result: CategoryListResult;
}

interface CategoryRankingResponse {
  result: Array<{
    recipeId: number;
    recipeTitle: string;
    recipeUrl: string;
    foodImageUrl: string;
    recipeIndication: string;
    recipeCost: string;
    recipePublishday: string;
    shop: number;
    pickup: number;
    recipeMaterial: string[];
    recipeDescription: string;
    nickname: string;
    rank: string;
  }>;
}

export class RakutenApiError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
    this.name = "RakutenApiError";
  }
}

export async function fetchCategoryList(): Promise<CategoryListResult> {
  if (_categoryCache && Date.now() < _categoryCache.expiresAt) {
    return _categoryCache.data;
  }
  const init: NextFetchInit = { cache: "no-store" };
  const res = await fetch(`${BASE_URL}/CategoryList/20170426?${authParams()}`, init);
  if (!res.ok)
    throw new RakutenApiError(res.status, `Rakuten CategoryList error: ${res.status}`);
  const json: CategoryListResponse = await res.json();
  _categoryCache = { data: json.result, expiresAt: Date.now() + CATEGORY_CACHE_TTL };
  return json.result;
}

export async function fetchCategoryRanking(categoryId: string): Promise<RakutenRecipe[]> {
  const init: NextFetchInit = { cache: "no-store" };
  const res = await fetch(
    `${BASE_URL}/CategoryRanking/20170426?${authParams()}&categoryId=${categoryId}`,
    init
  );
  if (!res.ok)
    throw new RakutenApiError(res.status, `Rakuten CategoryRanking error: ${res.status}`);
  const json: CategoryRankingResponse = await res.json();
  return json.result.map((r) => ({
    recipeId: String(r.recipeId),
    recipeTitle: r.recipeTitle,
    recipeUrl: r.recipeUrl,
    foodImageUrl: r.foodImageUrl,
    recipeIndication: r.recipeIndication,
    recipeCost: r.recipeCost,
    material: r.recipeMaterial ?? [],
    categoryId,
  }));
}

// ---- キーワード拡張 ----

const KEYWORD_SYNONYMS: Record<string, string[]> = {
  鶏肉: ["チキン", "鶏", "とりにく", "鶏もも", "鶏むね", "ささみ", "手羽", "鶏ひき"],
  豚肉: ["ポーク", "豚", "ぶたにく", "豚バラ", "豚ひき", "豚こま", "ロース"],
  牛肉: ["ビーフ", "牛", "ぎゅうにく", "牛バラ", "牛ひき", "ステーキ"],
  魚: ["さかな", "魚介", "シーフード", "海鮮", "刺身", "サーモン", "マグロ", "サバ", "タラ", "アジ", "ぶり"],
  卵: ["たまご", "玉子", "エッグ", "卵料理"],
  豆腐: ["とうふ", "豆腐料理", "湯豆腐", "冷奴"],
  野菜: ["ベジタブル", "野菜料理", "サラダ", "お野菜"],
  パスタ: ["スパゲッティ", "スパゲティ", "ペンネ", "マカロニ", "イタリアン", "ボロネーゼ", "カルボナーラ"],
  ご飯: ["ごはん", "炊き込み", "チャーハン", "丼", "おにぎり", "ライス", "炒飯"],
  スープ: ["汁物", "味噌汁", "鍋", "シチュー", "ポタージュ", "みそ汁"],
  揚げ物: ["天ぷら", "唐揚げ", "から揚げ", "フライ", "コロッケ", "とんかつ", "カツ"],
  炒め物: ["炒め", "いため", "ソテー", "炒飯"],
  煮物: ["煮込み", "おでん", "ブレイズ", "煮付け"],
  サラダ: ["サラダ", "和え物", "マリネ"],
  デザート: ["スイーツ", "ケーキ", "プリン", "アイス", "ゼリー", "和菓子"],
};

// カタカナ → ひらがな
function toHiragana(str: string): string {
  return str.replace(/[ァ-ヶ]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) - 0x60)
  );
}
// ひらがな → カタカナ
function toKatakana(str: string): string {
  return str.replace(/[ぁ-ゖ]/g, (c) =>
    String.fromCharCode(c.charCodeAt(0) + 0x60)
  );
}

/**
 * キーワードを複数のサーチトークンに展開する
 * - 同義語展開
 * - ひらがな/カタカナ両形式
 * - スペース区切りのトークン分割
 */
export function expandSearchTerms(keyword: string): string[] {
  const normalized = keyword.normalize("NFKC").trim();
  // スペース・読点で分割してトークン化
  const tokens = normalized.split(/[\s　、，,・]+/).filter((s) => s.length > 0);
  // 元のキーワード全体も含める
  if (!tokens.includes(normalized)) tokens.unshift(normalized);

  const expanded = new Set<string>();
  for (const token of tokens) {
    expanded.add(token);
    expanded.add(toHiragana(token));
    expanded.add(toKatakana(token));
    // 同義語展開
    for (const s of KEYWORD_SYNONYMS[token] ?? []) {
      expanded.add(s);
      expanded.add(toHiragana(s));
      expanded.add(toKatakana(s));
    }
    // 逆引き
    for (const [key, syns] of Object.entries(KEYWORD_SYNONYMS)) {
      if (syns.includes(token) || toHiragana(syns.join("")).includes(toHiragana(token))) {
        expanded.add(key);
        for (const s of syns) { expanded.add(s); expanded.add(toHiragana(s)); }
      }
    }
  }
  return Array.from(expanded).filter((s) => s.length > 0);
}

function recipeMatchesTerms(recipe: RakutenRecipe, terms: string[]): boolean {
  const materials = recipe.material ?? [];
  const title = recipe.recipeTitle;
  return terms.some(
    (t) => title.includes(t) || materials.some((m) => m.includes(t))
  );
}

/**
 * カテゴリ一覧から検索ワードにマッチするカテゴリIDを返す
 * （外部からキャッシュを与えることで再取得を避けられる）
 */
export async function getMatchingCategoryIds(searchTerms: string[]): Promise<string[]> {
  let cats: CategoryListResult;
  try {
    cats = await fetchCategoryList();
  } catch {
    return [];
  }
  // large + medium まで探索（small は粒度が細かすぎ & APIが対応しない場合がある）
  const candidates = [...cats.large, ...cats.medium];
  const matched = candidates.filter((c) =>
    searchTerms.some((t) => c.categoryName.includes(t))
  );
  // 重複 ID を除去して返す
  return Array.from(new Set(matched.map((c) => c.categoryId)));
}

/**
 * Rakuten Recipe の既知大カテゴリ ID 一覧（CategoryList 失敗時の最終 fallback）
 * 無効な ID は CategoryRanking が 404/400 を返すが Promise.allSettled で無視される。
 * https://webservice.rakuten.co.jp/documentation/recipe-category-list
 */
const HARDCODED_CATEGORY_IDS = [
  // 食材系
  "10", "11", "12", "13", "14", "15", "16", "17", "18", "19",
  // 料理ジャンル・器具・シーン
  "20", "21", "22", "23", "24", "25", "26", "27",
  // 国別料理
  "30", "31", "32", "33", "34", "35", "36", "37",
  // シーン・用途
  "40", "41", "42", "43", "44", "45", "46", "47", "48",
];

/**
 * fallback 用カテゴリ ID（大カテゴリのみ。medium は "30-498" 形式で API が受け付けない場合がある）
 * CategoryList が取れれば実際の ID を、失敗なら既知リストを返す。
 */
export async function getFallbackCategoryIds(limit = 40): Promise<string[]> {
  try {
    const cats = await fetchCategoryList();
    const ids = cats.large.map((c) => c.categoryId);
    // CategoryList が返す ID で足りなければ既知リストで補完
    const combined = Array.from(new Set([...ids, ...HARDCODED_CATEGORY_IDS]));
    return combined.slice(0, limit);
  } catch {
    return HARDCODED_CATEGORY_IDS.slice(0, limit);
  }
}

export { recipeMatchesTerms };
