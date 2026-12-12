import { NextRequest, NextResponse } from "next/server";
import { hasCountryFlagImage } from "@/lib/catalog-country.mjs";

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
const imageHosts = new Set(["upload.wikimedia.org", "thumb.wikimedia.org"]);
const cacheControl = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";

function countryFlagFallback(request: NextRequest, code: string) {
  return NextResponse.redirect(new URL(`/flags/${code}.svg`, request.url), {
    headers: { "Cache-Control": cacheControl },
  });
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code")?.trim().toUpperCase() || "";

  if (!/^[A-Z]{2}$/.test(code) || !hasCountryFlagImage(code)) {
    return new NextResponse("Unknown country code", { status: 400 });
  }

  const countryName = countryNames.of(code);
  if (!countryName || countryName === code) return countryFlagFallback(request, code);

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
    if (parsedImageUrl.protocol !== "https:" || !imageHosts.has(parsedImageUrl.hostname)) {
      throw new Error("Unexpected destination image host");
    }

    const image = await fetch(parsedImageUrl, {
      headers: { "User-Agent": "eSIMMobile/1.0 (country destination catalog)" },
      next: { revalidate: 604800 },
      signal: AbortSignal.timeout(5000),
    });
    const finalImageUrl = new URL(image.url);
    const contentType = image.headers.get("content-type") || "";
    const contentLength = Number(image.headers.get("content-length"));

    if (!image.ok || !imageHosts.has(finalImageUrl.hostname) || !contentType.startsWith("image/") ||
        (Number.isFinite(contentLength) && contentLength > 5_000_000) || !image.body) {
      throw new Error("Destination image response is invalid");
    }

    return new NextResponse(image.body, {
      headers: {
        "Cache-Control": cacheControl,
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return countryFlagFallback(request, code);
  }
}
