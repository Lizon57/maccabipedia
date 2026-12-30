import { createElement, type ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

// SectionFold is called as a plain function, so its hooks are stand-ins: the visit state is a spy,
// the page has hydrated, and refs and effects do nothing.
const setClosed = vi.fn();
let closedNow = false;
let keptUnder = "";
vi.mock("./hooks/use-visit-state", () => ({
  useVisitState: (key: string) => {
    keptUnder = key;
    return [closedNow, setClosed];
  },
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useSyncExternalStore: () => true,
  useRef: () => ({ current: null }),
  useEffect: () => {},
  useLayoutEffect: () => {},
}));

const { FoldView, SectionFold } = await import("./section-fold");

const props = {
  id: "x",
  title: "כותרת",
  count: "3 שחקנים",
  sectionClass: "s",
  titleClass: "t",
  children: createElement("p"),
};

describe("SectionFold", () => {
  it("draws the button form, and pressing it flips the kept state", () => {
    closedNow = false;
    const view = SectionFold(props) as ReactElement<{
      closed: boolean;
      asButton: boolean;
      onToggle: (event: { detail: number }) => void;
    }>;
    // Its own prefix: a scroll region or a tab set with the same id is another thing.
    expect(keptUnder).toBe("fold|x");
    expect(view.type).toBe(FoldView);
    expect(view.props.asButton).toBe(true);
    expect(view.props.closed).toBe(false);
    view.props.onToggle({ detail: 0 });
    expect(setClosed).toHaveBeenLastCalledWith(true);
  });
  it("opens a closed section when pressed", () => {
    closedNow = true;
    const view = SectionFold(props) as ReactElement<{
      closed: boolean;
      onToggle: (event: { detail: number }) => void;
    }>;
    expect(view.props.closed).toBe(true);
    view.props.onToggle({ detail: 0 });
    expect(setClosed).toHaveBeenLastCalledWith(false);
  });
});
