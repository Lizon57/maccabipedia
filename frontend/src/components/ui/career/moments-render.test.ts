import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { MomentStop } from "@/lib/career/moments";
import { MomentsSection } from "./moments-section";

const stop = (over: Partial<MomentStop>): MomentStop => ({
  key: 1,
  href: "/basketball/games/1",
  year: "1985",
  label: [{ kind: "text", text: "משחק הבכורה" }],
  score: "121:76",
  decided: null,
  opponent: "נגד הפועל רמת גן",
  date: "10 בנובמבר 1985",
  competition: "הליגה הלאומית",
  line: null,
  ...over,
});

describe("the high points on the page", () => {
  it("are a list of links, one a stop, the number of a record read left to right", () => {
    const record = stop({
      label: [
        { kind: "text", text: "השיא במשחק: " },
        { kind: "number", text: "47" },
        { kind: "text", text: "* נקודות" },
      ],
    });
    const last = stop({ key: 2, href: "/basketball/games/2" });
    const model = { title: "אירועים בולטים", stops: [record, last], note: "* הערה" };
    const html = renderToStaticMarkup(createElement(MomentsSection, { model }));
    expect(html.match(/<li[\s\S]*?<\/li>/g)).toHaveLength(2);
    expect(html.match(/href="\/basketball\/games\/\d"/g)).toEqual([
      'href="/basketball/games/1"',
      'href="/basketball/games/2"',
    ]);
    expect(html).toContain('<bdi dir="ltr">47</bdi>* נקודות');
    expect(html).toContain("אירועים בולטים");
    expect(html).toContain("* הערה");
  });
});
