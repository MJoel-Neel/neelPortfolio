import { ImageResponse } from "next/og";
import { getSite } from "@/lib/site";

export const dynamic = "force-dynamic";
export const alt = "Portfolio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Image de partage (LinkedIn, messageries) générée à partir des paramètres du site. */
export default async function OpengraphImage() {
  const { name, headline, settings } = await getSite();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#111111", color: "#F4EDE4" }}>
        <div style={{ fontSize: 28, letterSpacing: 6, textTransform: "uppercase", color: "#F25555" }}>Portfolio</div>
        <div style={{ fontSize: 96, fontWeight: 800, marginTop: 24, lineHeight: 1.05 }}>{name}</div>
        <div style={{ fontSize: 44, marginTop: 24, color: "#D9CFC3" }}>{headline}</div>
        {settings?.city && <div style={{ fontSize: 30, marginTop: 40, color: "#AAA095" }}>{settings.city}</div>}
        <div style={{ position: "absolute", right: 80, bottom: 70, width: 28, height: 28, borderRadius: 14, background: "#D62828" }} />
      </div>
    ),
    size,
  );
}
