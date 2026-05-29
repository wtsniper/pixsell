import { NextResponse } from "next/server";
import { getCategoryBenchmark, seedCategoryStatsIfEmpty } from "@/lib/stats/category-rates";
import type { ProductCategory } from "@/lib/compliance/types";

export async function GET(request: Request) {
  await seedCategoryStatsIfEmpty();
  const url = new URL(request.url);
  const category = (url.searchParams.get("category") || "general") as ProductCategory;
  const benchmark = await getCategoryBenchmark(category);
  return NextResponse.json({ category, benchmark });
}
