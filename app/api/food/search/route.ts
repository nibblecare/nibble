import { NextResponse } from "next/server";
import { searchCuratedFoods } from "@/lib/curated-foods/data";
import { relevanceScore } from "@/lib/food-name";

/**
 * Food search — backed by the curated everyday-foods database.
 *
 * USDA wrappers exist for potential future use, but text search is
 * intentionally curated-only: the curated DB gives clean generic results
 * that work for both adults and toddlers, without the noise that comes
 * from raw USDA or Open Food Facts queries.
 */

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const limit = Math.min(
    50,
    Math.max(1, Number(url.searchParams.get("limit") ?? 24)),
  );

  // Empty query → browse default selection
  if (!q) {
    return NextResponse.json({
      ok: true,
      results: searchCuratedFoods("", limit),
      total: 0,
    });
  }

  // Match curated DB and sort by relevance
  const matches = searchCuratedFoods(q, limit);
  matches.sort(
    (a, b) => relevanceScore(q, b.name) - relevanceScore(q, a.name),
  );

  return NextResponse.json({
    ok: true,
    results: matches,
    total: matches.length,
  });
}
