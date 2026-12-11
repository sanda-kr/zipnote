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
          background: "#f7f5ee",
          color: "#173e32",
          padding: "62px 70px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "2px solid #173e32", paddingBottom: 26 }}>
          <span style={{ fontSize: 34, fontWeight: 700, letterSpacing: 4 }}>ZIPNOTE</span>
          <span style={{ fontSize: 20 }}>MONTHLY REGIONAL RESEARCH</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 76, lineHeight: 1.08, fontWeight: 700, letterSpacing: -3 }}>
          <span>Your next neighborhood,</span>
          <span>in perspective.</span>
        </div>
        <div style={{ display: "flex", borderTop: "1px solid #9c9992", paddingTop: 25, fontSize: 23 }}>
          Monthly reports · Regional comparisons · Research guides
        </div>
      </div>
    ),
    size,
  );
}
