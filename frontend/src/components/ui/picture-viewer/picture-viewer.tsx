"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isModifiedClick } from "@/components/ui/links/jump";
import type { ViewerList, ViewerLists } from "@/lib/picture-viewer/types";

type Loaded = typeof import("./viewer-window");

type Open = {
  /** A new window for each press. */
  press: number;
  list: ViewerList;
  start: number;
  opener: HTMLElement;
  ViewerWindow: Loaded["ViewerWindow"];
};

let loading: Promise<Loaded | null> | null = null;

/** The window, its styles and its code: asked for at the first press, so a page does not carry them.
 * Null: they did not come, and the next press asks again. */
function load(): Promise<Loaded | null> {
  loading ??= import("./viewer-window").catch(() => {
    loading = null;
    return null;
  });
  return loading;
}

const pressed = (event: Event) =>
  event.target instanceof Element
    ? event.target.closest<HTMLAnchorElement>("a[data-picture]")
    : null;

/** A page's one picture viewer (T186): a press on a link with `data-picture` opens the window over
 * the page in place of following the link. The links stay server-drawn, with their addresses: with
 * no scripts, a middle click or "open in a new tab" they lead there. */
export function PictureViewer({ lists }: { lists: ViewerLists }) {
  const [open, setOpen] = useState<Open | null>(null);
  const router = useRouter();

  useEffect(() => {
    let here = true;
    let presses = 0;
    const early = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== "Enter") return;
      if (pressed(event) !== null) void load();
    };
    const onClick = (event: MouseEvent) => {
      const link = pressed(event);
      if (link === null || isModifiedClick(event)) return;
      const [key = "", at = ""] = (link.dataset.picture ?? "").split(":");
      const list = lists[key];
      const start = Number(at);
      if (list?.pictures[start] === undefined) return;
      // Before `next/link` hears it: it leaves a press that is taken alone.
      event.preventDefault();
      presses += 1;
      const press = presses;
      void load().then(async (loaded) => {
        const overtaken = () => !here || press !== presses;
        if (overtaken()) return;
        if (loaded === null) {
          // A page of ours goes through the router, which keeps the offline card over a lost
          // connection; a picture's file is the browser's.
          const href = link.getAttribute("href") ?? "";
          if (href.startsWith("/")) return router.push(href);
          return window.location.assign(link.href);
        }
        await loaded.backLanded();
        if (overtaken()) return;
        const { ViewerWindow } = loaded;
        setOpen({ press, list, start, opener: link, ViewerWindow });
      });
    };
    document.addEventListener("pointerdown", early, true);
    document.addEventListener("keydown", early, true);
    document.addEventListener("click", onClick, true);
    return () => {
      here = false;
      document.removeEventListener("pointerdown", early, true);
      document.removeEventListener("keydown", early, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [lists, router]);

  if (open === null) return null;
  const { press, list, start, opener, ViewerWindow } = open;
  return (
    <ViewerWindow
      key={press}
      list={list}
      start={start}
      opener={opener}
      // An old window's late close leaves a newer one be.
      onClosed={() => setOpen((now) => (now?.press === press ? null : now))}
    />
  );
}
