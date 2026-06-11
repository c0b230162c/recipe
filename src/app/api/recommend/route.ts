import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getProfile } from "@/models/userProfile";
import {
  filterRecipesByProfile,
  upsertRecommendations,
  toRecommendRecipe,
  getCachedRankings,
  searchCachedByKeyword,
} from "@/models/recommendRecipe";
import {
  fetchCategoryRanking,
  expandSearchTerms,
  getMatchingCategoryIds,
  getFallbackCategoryIds,
  recipeMatchesTerms,
  RakutenApiError,
} from "@/lib/rakuten";
import type { RakutenRecipe } from "@/types";

const CACHE_TTL_MINUTES = 60;
const MAX_RESULTS = 30;

async function fetchWithCache(categoryId: string): Promise<RakutenRecipe[]> {
  const cached = await getCachedRankings(categoryId, CACHE_TTL_MINUTES);
  if (cached) return cached;
  const fresh = await fetchCategoryRanking(categoryId);
  await upsertRecommendations(fresh);
  return fresh;
}

// Rakuten API への同時接続を制限するバッチフェッチ
async function fetchAllWithConcurrency(
  ids: string[],
  concurrency = 5
): Promise<RakutenRecipe[]> {
  const recipes: RakutenRecipe[] = [];
  for (let i = 0; i < ids.length; i += concurrency) {
    const batch = ids.slice(i, i + concurrency);
    const settled = await Promise.allSettled(batch.map(fetchWithCache));
    settled
      .filter((r): r is PromiseFulfilledResult<RakutenRecipe[]> => r.status === "fulfilled")
      .forEach((r) => recipes.push(...r.value));
  }
  return recipes;
}

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const profileName = searchParams.get("profileName") ?? "";
  const keyword     = searchParams.get("keyword") ?? "";
  const categoryId  = searchParams.get("categoryId") ?? "";
  const limit = Math.min(MAX_RESULTS, Math.max(1, parseInt(searchParams.get("limit") ?? "30", 10)));

  if (!process.env.RAKUTEN_APP_ID || !process.env.RAKUTEN_ACCESS_KEY) {
    return NextResponse.json(
      { error: "RAKUTEN_APP_ID または RAKUTEN_ACCESS_KEY が設定されていません" },
      { status: 503 }
    );
  }

  try {
    const profile =
      profileName && session.userId
        ? await getProfile(session.userId, profileName)
        : null;

    let recipes: RakutenRecipe[] = [];
    let categoryIds: string[] = [];

    if (categoryId) {
      // ---- 直接指定 ----
      categoryIds = [categoryId];
    } else if (keyword) {
      const searchTerms = expandSearchTerms(keyword);

      // ① キャッシュ内レシピからタイトル・材料で検索（API不要）
      const cachedMatches = await searchCachedByKeyword(searchTerms, CACHE_TTL_MINUTES);
      recipes = cachedMatches; // まずキャッシュ分を確保

      // ② limit に満たない場合はカテゴリ検索でAPIから補完
      // キーワード検索時は全大カテゴリを対象にしてキャッシュを広げる
      if (cachedMatches.length < limit) {
        const [matched, broad] = await Promise.all([
          getMatchingCategoryIds(searchTerms),
          getFallbackCategoryIds(),
        ]);
        categoryIds = Array.from(new Set([...matched, ...broad]));
      }
    } else {
      // ---- デフォルト: 大カテゴリ全件 ----
      categoryIds = await getFallbackCategoryIds(10);
    }

    // categoryIds が決まった場合はキャッシュ優先でフェッチして結果にマージ
    if (categoryIds.length > 0) {
      const fetched = await fetchAllWithConcurrency(categoryIds);

      // キーワードがある場合は材料・タイトルで絞り込んでからマージ
      const toMerge = keyword
        ? (() => {
            const searchTerms = expandSearchTerms(keyword);
            const filtered = fetched.filter((r) => recipeMatchesTerms(r, searchTerms));
            // 絞り込みが少なすぎる場合はフィルタなしで全件マージ（キャッシュ補完優先）
            return filtered.length >= 3 ? filtered : fetched;
          })()
        : fetched;

      // キャッシュ検索結果と重複しない分だけ追加
      const existingIds = new Set(recipes.map((r) => r.recipeId));
      recipes = [...recipes, ...toMerge.filter((r) => !existingIds.has(r.recipeId))];
    }

    // プロフィールフィルタ
    if (profile) {
      recipes = filterRecipesByProfile(recipes, profile);
    }

    // 重複排除
    const seen = new Set<string>();
    recipes = recipes.filter((r) => {
      if (seen.has(r.recipeId)) return false;
      seen.add(r.recipeId);
      return true;
    });

    return NextResponse.json({
      recipes: recipes.slice(0, limit).map(toRecommendRecipe),
      total: recipes.length,
    });
  } catch (e) {
    console.error("recommend error:", e);
    if (e instanceof RakutenApiError && e.statusCode === 400) {
      return NextResponse.json(
        { error: "Rakuten API IDが無効です。正しいApp IDを.envに設定してください" },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "レシピの取得に失敗しました" }, { status: 502 });
  }
}
