import { describe, expect, it } from "vitest";
import { findPhysical } from "./check-rtl.mjs";

describe("findPhysical (css)", () => {
  it.each([
    "margin-left: 1px;",
    "padding-right: 2px;",
    "border-left: 1px solid red;",
    "border-right-width: 1px;",
    "border-top-left-radius: 4px;",
    "left: 0;",
    "a { right: 0 }",
    "text-align: left;",
    "float: right;",
    "clear: left;",
  ])("flags %s", (line) => {
    expect(findPhysical(line, "css")).toHaveLength(1);
  });

  it.each([
    "margin-inline-start: 1px;",
    "padding-inline-end: 2px;",
    "border-start-start-radius: 4px;",
    "inset-inline-start: 0;",
    "text-align: start;",
    "float: inline-end;",
    "background: red;",
  ])("accepts %s", (line) => {
    expect(findPhysical(line, "css")).toEqual([]);
  });

  it("reports the 1-based line and the text", () => {
    const hits = findPhysical("a {\n  color: red;\n  margin-left: 1px;\n}", "css");
    expect(hits).toEqual([{ line: 3, text: "margin-left: 1px;" }]);
  });

  it("ignores comments, including multi-line ones", () => {
    expect(findPhysical("/* margin-left: 1px; */", "css")).toEqual([]);
    expect(findPhysical("/*\n margin-left: 1px;\n*/\na { color: red }", "css")).toEqual([]);
  });

  it("allows a line marked rtl-ok", () => {
    expect(findPhysical("margin-left: 1px; /* rtl-ok: icon */", "css")).toEqual([]);
  });
});

describe("findPhysical (script)", () => {
  it.each([
    "style={{ marginLeft: 4 }}",
    "style={{ paddingRight: 4 }}",
    "const s = { borderLeft: '1px' };",
    'const s = { textAlign: "left" };',
    "const s = { float: 'right' };",
  ])("flags %s", (line) => {
    expect(findPhysical(line, "script")).toHaveLength(1);
  });

  it.each([
    "style={{ marginInlineStart: 4 }}",
    'const s = { textAlign: "start" };',
    'const url = "http://x/left";',
  ])("accepts %s", (line) => {
    expect(findPhysical(line, "script")).toEqual([]);
  });

  it("ignores comments and honours rtl-ok", () => {
    expect(findPhysical("// marginLeft: 4", "script")).toEqual([]);
    expect(findPhysical("/* paddingRight: 4 */", "script")).toEqual([]);
    expect(findPhysical("const s = { marginLeft: 4 }; // rtl-ok", "script")).toEqual([]);
  });
});
