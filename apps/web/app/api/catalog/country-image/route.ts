import { NextRequest, NextResponse } from "next/server";
import { hasCountryFlagImage } from "@/lib/catalog-country.mjs";

const cacheControl = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code")?.trim().toUpperCase() || "";

  if (!/^[A-Z]{2}$/.test(code) || !hasCountryFlagImage(code)) {
    return new NextResponse("Unknown country code", { status: 400 });
  }

  return NextResponse.redirect(
    new URL(`/shared/esim-country-images/${code}.webp`, request.url),
    {
      status: 307,
      headers: { "Cache-Control": cacheControl },
    },
  );
}
