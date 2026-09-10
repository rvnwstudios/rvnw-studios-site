import { ImageResponse } from "next/og";

export const alt = "RVNW Studios — Brand, Web, and Product for Businesses Ready to Move";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Loaded once at module scope (predictable, non-request value) so the
// statically-generated image doesn't refetch on every build cache miss.
// Pattern from the Next.js `next/og` docs: resolve the font file URL out of
// the CSS2 endpoint, then fetch the actual font bytes.
async function loadGoogleFont(family: string, weight: number) {
  const css = await (
    await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}`)
  ).text();
  const match = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/);
  if (!match) throw new Error(`Could not resolve font file for ${family} ${weight}`);
  const res = await fetch(match[1]);
  return res.arrayBuffer();
}

const [publicSansBold, instrumentSansRegular, instrumentSansMedium, jetbrainsMono] =
  await Promise.all([
    loadGoogleFont("Public+Sans", 600),
    loadGoogleFont("Instrument+Sans", 400),
    loadGoogleFont("Instrument+Sans", 500),
    loadGoogleFont("JetBrains+Mono", 500),
  ]);

const INK = "#0a0a0a";
const PAPER = "#f7f5f0";
const HERO = "#ff5a1f";
const GRID = "#8c8c88";

// Static echo of HeroGrid.tsx's ambient dot grid — no <animate>, since
// satori's SVG renderer doesn't run SMIL.
function BackgroundGrid() {
  const cols = 13;
  const rows = 7;
  const maxX = cols - 1;
  const maxY = rows - 1;
  const nodes: { x: number; y: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) nodes.push({ x: c, y: r });
  }

  return (
    <svg
      width={size.width}
      height={size.height}
      viewBox={`0 0 ${maxX} ${maxY}`}
      preserveAspectRatio="none"
      style={{ position: "absolute", inset: 0 }}
    >
      <g stroke={PAPER} strokeOpacity={0.06} strokeWidth={maxX / 480}>
        {Array.from({ length: cols }, (_, c) => (
          <line key={`v${c}`} x1={c} y1={0} x2={c} y2={maxY} />
        ))}
        {Array.from({ length: rows }, (_, r) => (
          <line key={`h${r}`} x1={0} y1={r} x2={maxX} y2={r} />
        ))}
      </g>
      <g fill={PAPER} fillOpacity={0.18}>
        {nodes.map((n, i) => (
          <circle key={i} cx={n.x} cy={n.y} r={maxX / 280} />
        ))}
      </g>
      <circle cx={maxX} cy={1} r={maxX / 130} fill={HERO} fillOpacity={0.9} />
    </svg>
  );
}

// RVNW bracket mark, extracted from the horizontal-logo SVG's orange path
// and re-baselined to a tight 0 0 170 170 box so it drops in at any size.
function Mark({ size: markSize }: { size: number }) {
  return (
    <svg width={markSize} height={markSize} viewBox="0 0 170 170" fill="none">
      <path
        fill={HERO}
        d="M164.53,113.12h-27.52c-4.25,0-6.67,4.87-4.09,8.25l30.47,40.05c2.58,3.38.16,8.25-4.09,8.25h-40.4c-1.61,0-3.12-.75-4.09-2.03l-35.21-46.28c-2.58-3.38-.16-8.25,4.09-8.25h21.43c11.88,0,21.52-9.21,21.52-20.57v-30.85c0-11.36-9.63-20.57-21.52-20.57h-40.58c-11.88,0-21.52,9.21-21.52,20.57v102.83c0,2.84-2.3,5.14-5.14,5.14H5.14c-2.84,0-5.14-2.3-5.14-5.14V46.28c0-2.84,2.3-5.14,5.14-5.14h16.37c11.88,0,21.52-9.21,21.52-20.57V5.14c0-2.84,2.3-5.14,5.14-5.14h76.41c1.32,0,2.6.51,3.55,1.42l39.95,38.19c1.01.97,1.59,2.31,1.59,3.72v64.64c0,2.84-2.3,5.14-5.14,5.14Z"
      />
    </svg>
  );
}

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: INK,
          padding: "72px 80px",
          fontFamily: "Instrument Sans",
        }}
      >
        <BackgroundGrid />

        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Mark size={40} />
          <span
            style={{
              fontFamily: "Public Sans",
              fontWeight: 600,
              fontSize: 28,
              letterSpacing: "0.02em",
              color: PAPER,
            }}
          >
            STUDIOS
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 28,
            maxWidth: 920,
          }}
        >
          <div style={{ display: "flex", width: 64, height: 4, background: HERO }} />
          <span
            style={{
              fontFamily: "Public Sans",
              fontWeight: 600,
              fontSize: 60,
              lineHeight: 1.12,
              color: PAPER,
            }}
          >
            Brand, Web, and Product for Businesses Ready to Move
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ display: "flex", width: 8, height: 8, borderRadius: 4, background: HERO }} />
          <span
            style={{
              fontFamily: "JetBrains Mono",
              fontWeight: 500,
              fontSize: 18,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: GRID,
            }}
          >
            RVNW Studios — Digital Studio
          </span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Public Sans", data: publicSansBold, weight: 600, style: "normal" },
        { name: "Instrument Sans", data: instrumentSansRegular, weight: 400, style: "normal" },
        { name: "Instrument Sans", data: instrumentSansMedium, weight: 500, style: "normal" },
        { name: "JetBrains Mono", data: jetbrainsMono, weight: 500, style: "normal" },
      ],
    }
  );
}
