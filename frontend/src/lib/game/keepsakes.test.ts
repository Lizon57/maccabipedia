import { beforeEach, describe, expect, it, vi } from "vitest";

const SIZES: Record<number, [number, number]> = { 1: [1000, 500], 2: [600, 900], 3: [210, 135] };

/** The model over three stored pictures: a wide one, a tall one and a tiny one. */
async function build(items: { kind: "ticket" | "poster"; wiki_page_id: number }[]) {
  const { buildKeepsakes } = await import("./keepsakes");
  return buildKeepsakes(items, { heading: ["יריבה"], line: ["ליגה"] });
}

describe("buildKeepsakes", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doMock("../collectibles/picture", () => ({
      collectiblePicture: (id: number) => {
        const size = SIZES[id];
        if (size === undefined) return null;
        const picture = { src: `/${id}.jpg`, width: size[0], height: size[1] };
        return { small: picture, large: picture };
      },
    }));
    return () => vi.doUnmock("../collectibles/picture");
  });

  it("names a lone ticket in the title only", async () => {
    const model = await build([{ kind: "ticket", wiki_page_id: 1 }]);
    expect(model).toMatchObject({ title: "כרטיס המשחק", named: false, rowHeight: 220 });
    expect(model?.items).toMatchObject([{ href: "/1.jpg", ratio: 2 }]);
  });

  it("names each picture where the kinds differ, and not two tickets", async () => {
    const ticket = { kind: "ticket", wiki_page_id: 1 } as const;
    const mixed = await build([ticket, { kind: "poster", wiki_page_id: 2 }]);
    expect(mixed).toMatchObject({ title: "מזכרות מהמשחק", named: true });
    expect(mixed?.items.map((item) => item.name)).toEqual(["כרטיס המשחק", "כרזת המשחק"]);
    const two = await build([ticket, { kind: "ticket", wiki_page_id: 2 }]);
    expect(two).toMatchObject({ title: "כרטיסי המשחק", named: false });
  });

  it("gives the viewer the same pictures, with the game's words and no button", async () => {
    const ticket = { kind: "ticket", wiki_page_id: 1 } as const;
    const model = await build([ticket, { kind: "poster", wiki_page_id: 2 }]);
    expect(model?.items.map((item) => item.view)).toEqual(["game:0", "game:1"]);
    expect(model?.viewer.game?.partial).toBe(false);
    expect(model?.viewer.game?.pictures).toMatchObject([
      { title: "כרטיס המשחק", heading: ["יריבה"], line: ["ליגה"], href: null },
      { title: "כרזת המשחק", href: null },
    ]);
  });

  it("draws no picture larger than it is", async () => {
    expect((await build([{ kind: "ticket", wiki_page_id: 3 }]))?.rowHeight).toBe(135);
  });

  it("leaves out an item with no stored picture, and the block with it", async () => {
    const poster = { kind: "poster", wiki_page_id: 9 } as const;
    expect(await build([poster])).toBeNull();
    const model = await build([{ kind: "ticket", wiki_page_id: 1 }, poster]);
    expect(model?.title).toBe("כרטיס המשחק");
  });
});
