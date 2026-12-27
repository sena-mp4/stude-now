import { describe, expect, it } from "vitest";
import { sanitizeText } from "@/domain/sanitize";

describe("sanitizeText", () => {
  it("neutraliza script e tags HTML mantendo o texto util", () => {
    const dirty = "Olá <script>alert('xss')</script><b>mundo</b>\u0000!";
    const clean = sanitizeText(dirty);
    expect(clean).not.toContain("<script>");
    expect(clean).not.toContain("alert");
    expect(clean).not.toContain("<b>");
    expect(clean).toContain("Olá");
    expect(clean).toContain("mundo");
  });
});
