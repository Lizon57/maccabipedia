import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SectionCard } from "./section-card";
import { FoldView } from "./section-fold";

const render = (props: Partial<Parameters<typeof SectionCard>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(
      SectionCard,
      { id: "x-heading", title: "כותרת", ...props } as Parameters<typeof SectionCard>[0],
      createElement("p", null, "תוכן"),
    ),
  );

describe("SectionCard without fold", () => {
  const out = render({ bar: true });
  it("is the plain heading and content, no button and no wrapper", () => {
    expect(out).not.toContain("<button");
    expect(out).not.toContain("data-closed");
    expect(out).toMatch(/<h2 id="x-heading" class="[^"]*">כותרת<\/h2><p>תוכן<\/p>/);
  });
});

describe("SectionCard with fold, as the server sends it", () => {
  const out = render({ bar: true, fold: { count: "43 שחקנים" } });
  it("is open: no data-closed, the content not hidden, no count", () => {
    expect(out).not.toContain("data-closed");
    expect(out).not.toMatch(/<div[^>]*hidden/);
    expect(out).not.toContain("43 שחקנים");
  });
  it("shows the bar's face as a span: no button without scripts", () => {
    expect(out).not.toContain("<button");
    expect(out).toMatch(/<h2 id="x-heading"[^>]*><span class="[^"]*fold[^"]*">/);
  });
  it("keeps the section labelled by its heading and the content in its wrapper", () => {
    expect(out).toContain('aria-labelledby="x-heading"');
    expect(out).toMatch(/<div class="[^"]*content[^"]*"><p>תוכן<\/p><\/div>/);
  });
});

// createElement takes the children as its third argument; the type asks for them in the props.
type FoldProps = Parameters<typeof FoldView>[0];
const Fold = FoldView as unknown as FunctionComponent<Omit<FoldProps, "children">>;

describe("FoldView, the client form", () => {
  const view = (over: Partial<Parameters<typeof FoldView>[0]> = {}) =>
    renderToStaticMarkup(
      createElement(
        Fold,
        {
          id: "x-heading",
          title: "כותרת",
          count: "43 שחקנים",
          sectionClass: "s",
          titleClass: "t",
          closed: false,
          asButton: true,
          onToggle: () => {},
          ...over,
        },
        createElement("p", null, "תוכן"),
      ),
    );

  it("open: one button, expanded, no data-closed, content shown, no count", () => {
    const out = view();
    expect(out.match(/<button/g)).toHaveLength(1);
    expect(out).toMatch(/<h2[^>]*><button[^>]*aria-expanded="true"/);
    expect(out).not.toContain("data-closed");
    expect(out).not.toMatch(/<div[^>]*hidden/);
    expect(out).not.toContain("43 שחקנים");
  });
  it("closed: data-closed on the section, collapsed, content hidden, the count in the button", () => {
    const out = view({ closed: true });
    expect(out).toMatch(/^<section[^>]* data-closed=""/);
    expect(out).toMatch(/<button[^>]*aria-expanded="false"[^>]*>.*43 שחקנים.*<\/button>/);
    expect(out).toMatch(/<div class="[^"]*content[^"]*" hidden="">/);
  });
  it("closed with no count: the title only", () => {
    const out = view({ closed: true, count: null });
    expect(out).toContain("data-closed");
    expect(out).not.toMatch(/fold-count/);
  });
  it("the server form is a span with no button, whatever the state", () => {
    const out = view({ asButton: false });
    expect(out).not.toContain("<button");
    expect(out).toMatch(/<h2[^>]*><span class="[^"]*fold[^"]*">/);
  });
  it("the sign is silent", () => {
    expect(view()).toContain('aria-hidden="true"');
  });
  it("wires the button to onToggle", () => {
    let pressed = 0;
    const tree = FoldView({
      id: "a",
      title: "t",
      count: null,
      sectionClass: "s",
      titleClass: "t",
      closed: false,
      asButton: true,
      onToggle: () => {
        pressed += 1;
      },
      children: null,
    });
    const heading = (tree.props as { children: { props: { children: unknown } }[] }).children[0];
    const button = heading?.props.children as { type: string; props: { onClick: () => void } };
    expect(button.type).toBe("button");
    button.props.onClick();
    expect(pressed).toBe(1);
  });
});

describe("SectionCard with an action", () => {
  const out = render({ bar: true, action: createElement("div", null, "מתג") });
  it("puts the control on the bar beside the heading, not inside it", () => {
    expect(out).toMatch(/<h2 id="x-heading" class="[^"]*">כותרת<\/h2><div>מתג<\/div>/);
    expect(out).toContain("<p>תוכן</p>");
  });
});

describe("SectionCard with a legend", () => {
  const legend = [{ key: "g", entries: [{ key: "a", sign: "*", label: "דקה לא ידועה" }] }];

  it("makes the title the button of its window, which is a sibling of the heading", () => {
    const out = render({ legend });
    expect(out).toMatch(/<h2 id="x-heading"[^>]*><button[^>]*popoverTarget="x-heading-legend"/i);
    expect(out).toMatch(/<\/h2><div id="x-heading-legend" popover="auto"/);
    expect(out).toContain("מקרא: כותרת");
    expect(out).toContain("דקה לא ידועה");
  });
  it("with nothing to explain, the title is plain", () => {
    expect(render({ legend: [] })).not.toContain("<button");
  });
  it("on a folding bar the heading holds the title only: the fold is beside it", () => {
    const out = render({ bar: true, fold: { count: "43 שחקנים" }, legend });
    expect(out).toMatch(/<h2 id="x-heading"[^>]*><button[^>]*>כותרת<\/button><\/h2><span/);
  });
});
