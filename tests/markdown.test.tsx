import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "@/components/Markdown";

describe("Markdown sûr", () => {
  it("n'interprète pas le HTML brut ni les scripts", () => {
    const html = renderToStaticMarkup(Markdown({ source: "# Titre\n\n<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1))" }));
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/onerror/i);
    expect(html).not.toMatch(/href="javascript:/i);
    expect(html).toContain("<h2>Titre</h2>");
  });
});
