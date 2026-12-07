import { ImageResponse } from "next/og";

export const alt = "ZIPNOTE — Housing market research";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f7f5f0",
          color: "#161616",
          padding: "62px 70px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "2px solid #161616", paddingBottom: 26 }}>
          <span style={{ fontSize: 34, fontWeight: 700, letterSpacing: 4 }}>ZIPNOTE</span>
          <span style={{ fontSize: 20 }}>HOUSING RESEARCH</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 76, lineHeight: 1.08, fontWeight: 700, letterSpacing: -3 }}>
          <span>Housing market,</span>
          <span>in context.</span>
        </div>
        <div style={{ display: "flex", borderTop: "1px solid #9c9992", paddingTop: 25, fontSize: 23 }}>
          Applications · Regional prices · Weekly briefings
        </div>
      </div>
    ),
    size,
  );
}
