import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ExternalLink } from "./external-link";

const html = (href: string, icon?: boolean) =>
  renderToStaticMarkup(
    createElement(ExternalLink, { href, icon } as Parameters<typeof ExternalLink>[0], "אתר"),
  );

describe("ExternalLink", () => {
  it("opens in a new tab, without opener, and says so to screen readers", () => {
    const out = html("https://example.com/a");
    expect(out).toContain('target="_blank"');
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).toContain("נפתח בלשונית חדשה");
    expect(out).toContain("<svg");
  });

  it("can leave the arrow out", () => {
    expect(html("https://example.com/a", false)).not.toContain("<svg");
  });

  it("shows an address that is not http or https as text, never a link", () => {
    const out = html("javascript:alert(1)");
    expect(out).not.toContain("<a ");
    expect(out).toContain("אתר");
  });
});
