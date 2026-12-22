import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ICON_LABEL } from "@/lib/labels";
import type { IconKind } from "@/lib/season/squad";
import { CoachSilhouette, PlayerIcon } from "./player-icons";

const KINDS = Object.keys(ICON_LABEL) as IconKind[];
const icon = (kind: IconKind, named?: boolean) =>
  renderToStaticMarkup(createElement(PlayerIcon, { kind, named }));

describe("PlayerIcon", () => {
  it.each(KINDS)("names the %s icon", (kind) => {
    const html = icon(kind);
    expect(html).toContain(`aria-label="${ICON_LABEL[kind]}"`);
    expect(html).toContain('role="img"');
  });
  it("draws four different pictures", () => {
    expect(new Set(KINDS.map((kind) => icon(kind))).size).toBe(4);
  });
  it("is decorative when the words sit beside it", () => {
    const html = icon("captain", false);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("aria-label");
    expect(html).not.toContain("role=");
  });
  it("draws no literal colour", () => {
    for (const kind of KINDS) expect(icon(kind)).not.toMatch(/#[0-9a-f]{3,6}|fill="|stroke="/i);
  });
});

describe("CoachSilhouette", () => {
  it("is hidden from readers and takes the caller's class", () => {
    const html = renderToStaticMarkup(createElement(CoachSilhouette, { className: "mine" }));
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("mine");
    expect(html).not.toContain("<title");
  });
});
