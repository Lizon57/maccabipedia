import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EventIcon, type EventIconKind } from "./event-icons";

const KINDS: EventIconKind[] = [
  "goal",
  "assist",
  "yellow-card",
  "red-card",
  "second-yellow",
  "sub-in",
  "sub-out",
  "sub-swap",
  "glove",
  "captain",
];

const html = (kind: EventIconKind, label?: string) =>
  renderToStaticMarkup(createElement(EventIcon, { kind, label }));

describe("EventIcon", () => {
  it.each(KINDS)("%s draws one or two svgs, hidden from screen readers without a label", (kind) => {
    const out = html(kind);
    expect(out).toContain("<svg");
    expect(out).toContain('aria-hidden="true"');
    expect(out).not.toContain("aria-label");
  });

  it.each(KINDS)("%s with a label is an image with that name", (kind) => {
    const out = html(kind, "שם");
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="שם"');
    expect(out).toMatch(/^<(svg|span)[^>]*role="img"/);
  });

  it("writes no colour: every fill and stroke is a class", () => {
    for (const kind of KINDS) expect(html(kind)).not.toMatch(/(fill|stroke)="(?!none)/);
  });

  it("a second yellow is a yellow and a red card side by side", () => {
    const out = html("second-yellow");
    expect(out.match(/<svg/g)).toHaveLength(2);
    expect(out).toContain("yellow-card");
    expect(out).toContain("red-card");
  });
});
