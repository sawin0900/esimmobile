import { NextRequest, NextResponse } from "next/server";
import { hasCountryFlagImage } from "@/lib/catalog-country.mjs";

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code")?.trim().toUpperCase() || "";

  if (!/^[A-Z]{2}$/.test(code) || !hasCountryFlagImage(code)) {
    return new NextResponse("Unknown country code", { status: 400 });
  }

  const countryName = countryNames.of(code);
  if (!countryName || countryName === code) {
    return NextResponse.redirect(new URL(`/flags/${code}.svg`, request.url), {
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" },
    });
  }

  try {
    const response = await fetch(
      `https://en.wikivoyage.org/api/rest_v1/page/summary/${encodeURIComponent(countryName)}`,
      {
        headers: { "User-Agent": "eSIMMobile/1.0 (country destination catalog)" },
        next: { revalidate: 604800 },
        signal: AbortSignal.timeout(5000),
      },
    );

    if (!response.ok) throw new Error("Destination image is unavailable");

    const summary = await response.json();
    const imageUrl = summary.thumbnail?.source || summary.originalimage?.source;
    if (!imageUrl) throw new Error("Destination image is unavailable");

    const parsedImageUrl = new URL(imageUrl);
    if (parsedImageUrl.hostname !== "upload.wikimedia.org" && parsedImageUrl.hostname !== "thumb.wikimedia.org") {
      throw new Error("Unexpected destination image host");
    }

    return NextResponse.redirect(parsedImageUrl, {
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" },
    });
  } catch {
    return NextResponse.redirect(new URL(`/flags/${code}.svg`, request.url), {
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" },
    });
  }
}
