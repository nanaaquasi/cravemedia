import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";


const ALLOWED_IMAGE_ORIGINS = [
  "image.tmdb.org",
  "books.google.com",
  "covers.openlibrary.org",
  "s4.anilist.co",
  "images.unsplash.com",
  "lh3.googleusercontent.com",
];

function isAllowedPosterUrl(urlStr: string): boolean {
  try {
    const u = new URL(urlStr.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    return ALLOWED_IMAGE_ORIGINS.some(
      (origin) =>
        u.hostname === origin || u.hostname.endsWith(`.${origin}`),
    );
  } catch {
    return false;
  }
}

async function loadPoster(url: string) {
  try {
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(2200),
    });
    const mime = response.headers.get("content-type")?.split(";")[0];
    if (!response.ok || !mime || !/^image\/(png|jpeg|gif)$/.test(mime)) return null;
    const data = Buffer.from(await response.arrayBuffer());
    if (!data.length || data.length > 4_000_000) return null;
    return `data:${mime};base64,${data.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const title = params.get("title")?.trim().slice(0, 160);
  const challenge = params.get("type") === "Challenge";
  const journey = params.get("type") === "Journey";
  const urls = (params.get("posters") || "").split(",").filter(isAllowedPosterUrl).slice(0, 3);
  const covers = title
    ? (await Promise.all(urls.map(loadPoster))).filter((src) => src !== null)
    : [];
  // Draw the central poster last so the two angled covers sit behind it.
  const order = covers.length === 3 ? [0, 2, 1] : covers.map((_, i) => i);
  const [background, semiBold, bold] = await Promise.all([
    readFile(path.join(process.cwd(), "src/app/api/og/cinema.jpg")),
    readFile(path.join(process.cwd(), "src/app/api/og/syne/Syne-SemiBold.ttf")),
    readFile(path.join(process.cwd(), "src/app/api/og/syne/Syne-Bold.ttf")),
  ]);
  const size = !title || title.length < 14 ? 90 : title.length < 27 ? 72 : title.length < 40 ? 60 : 48;

  return new ImageResponse(
    <div style={{
      display: "flex", width: "100%", height: "100%", color: "white",
      backgroundColor: "#120617", fontFamily: "Syne", fontWeight: 700, flexDirection: "column",
      padding: "65px 74px", justifyContent: "space-between",
    }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt="" width="1200" height="630" src={`data:image/jpeg;base64,${background.toString("base64")}`}
        style={{ position: "absolute", left: 0, top: 0, opacity: covers.length ? 0.28 : 1 }} />
      <div style={{ display: "flex", alignItems: "center", fontSize: 50, letterSpacing: -2, fontWeight: 600 }}>
        <svg width="48" height="48" viewBox="0 0 48 48" style={{ marginRight: 12 }}>
          <path fill="#ff49a5" d="M21 3Q23 23 42 25Q23 27 21 47Q19 27 0 25Q19 23 21 3Z"/>
          <path fill="#ffadce" d="M40 0Q41 7 48 8Q41 9 40 16Q39 9 32 8Q39 7 40 0Z"/>
        </svg>
        Craveo
      </div>
      {title ? (
        <div style={{ display: "flex", flexDirection: "column", width: covers.length ? 550 : 475 }}>
          <div style={{ fontSize: 23, letterSpacing: 5, color: "#ff79bc", marginBottom: 20 }}>
            {challenge ? "CHALLENGE" : journey ? "JOURNEY" : "CRAVELIST"}
          </div>
          <div style={{ fontSize: size, letterSpacing: -2, lineHeight: 1.06, lineClamp: 4, wordBreak: "break-word" }}>
            {title}
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", fontSize: 80, lineHeight: 1.04, letterSpacing: -4 }}>
          <div>What are you</div>
          <div style={{ color: "#ff58ad", fontSize: 110, letterSpacing: -6 }}>craving?</div>
        </div>
      )}
      <div style={{ display: "flex", fontSize: 22, fontWeight: 600, color: "#f3dce9", alignItems: "center" }}>
        {title ? (challenge ? "Play the challenge" : journey ? "Explore the journey" : "See the full list") : "Movies  ·  TV shows  ·  Anime  ·  Books"}
        {title && <svg width="38" height="30" viewBox="0 0 38 30" style={{ marginLeft: 15 }}>
          <path stroke="#ff58ad" strokeWidth="3" fill="none" d="M0 15H34M22 3L34 15L22 27"/>
        </svg>}
      </div>
      {order.map((index) => {
        const offset = index - (covers.length - 1) / 2;
        const front = index === Math.floor(covers.length / 2);
        return (
          <div key={index} style={{
            display: "flex", position: "absolute", left: 738 + offset * 112,
            top: front ? 100 : 138, transform: `rotate(${offset * 12}deg)`,
            borderRadius: 17, overflow: "hidden", border: "2px solid #ffffff55",
            boxShadow: "0 18px 40px #05020fcc",
          }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="" src={covers[index]} width="272" height="408" style={{ objectFit: "cover" }} />
          </div>
        );
      })}
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Syne", data: semiBold, weight: 600 },
        { name: "Syne", data: bold, weight: 700 },
      ],
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    },
  );
}
