"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  type MouseEvent,
  type ReactNode,
  useContext,
  useOptimistic,
  useTransition,
} from "react";
import { DropList } from "@/components/ui/drop-list";
import { usePlaceOnBack } from "@/components/ui/hooks/use-place-on-back";
import type { Drop } from "@/lib/drop";
import { ANY_CHOICE } from "@/lib/labels";

type Shared = {
  /** The query on screen or, while a choice is on its way, the one asked for. */
  asked: URLSearchParams;
  hrefOf: (key: string, value: string, anchor?: string) => string;
  press: (href: string) => void;
};

const DropContext = createContext<Shared | null>(null);

/** Holds what the drop-downs of a page last asked for (T197): each choice is put on top of it, so
 * two quick ones both count, whichever row they stand in. The links in the server's HTML are plain
 * ones, for a page without scripts. ``anchor``: where an address with a choice opens. */
export function DropAddress({
  anchor = "results",
  children,
}: {
  anchor?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const path = usePathname();
  const [, start] = useTransition();
  const [asked, setAsked] = useOptimistic(useSearchParams().toString());
  usePlaceOnBack();
  const shared: Shared = {
    asked: new URLSearchParams(asked),
    hrefOf(key, value, at = anchor) {
      const query = new URLSearchParams(asked);
      if (value === "") query.delete(key);
      else query.set(key, value);
      const chosen = [...query.keys()].some((name) => name !== "sport" && name !== "tab");
      return `${path}${query.size === 0 ? "" : `?${query}`}${chosen ? `#${at}` : ""}`;
    },
    press(href) {
      start(() => {
        setAsked(new URL(href, "http://site").searchParams.toString());
        router.push(href, { scroll: false });
      });
    },
  };
  return <DropContext value={shared}>{children}</DropContext>;
}

/** A drop-down whose choice is not in the address: what is chosen, where its links lead and what a
 * press does. Only a client component can give it. */
export type DropLocal = {
  chosen: string;
  href: string;
  press: (value: string, event: MouseEvent<HTMLAnchorElement>) => void;
};

/** One drop-down of a `DropRow`, "הכול" first in a filter. Its choices are worked out over what the
 * page last asked for. */
export function DropPick({
  drop: { key, label, choices, filter },
  local,
  anchor,
  className,
}: {
  drop: Drop;
  local?: DropLocal;
  /** Where an address with a choice opens, when it is not the page's own place. */
  anchor?: string;
  className?: string;
}) {
  const shared = useContext(DropContext);
  const asked = local?.chosen ?? shared?.asked.get(key) ?? "";
  const listed = [...(filter ? [{ value: "", label: ANY_CHOICE }] : []), ...choices];
  // a value of the address that is no choice here is as if it was not there
  const chosen = listed.find(({ value }) => value === asked) ?? listed[0];
  return (
    <DropList
      id={`drop-${key}`}
      label={label}
      value={chosen?.label ?? ""}
      choices={listed.map((choice) => ({
        ...choice,
        href: local?.href ?? shared?.hrefOf(key, choice.value, anchor) ?? "",
        current: choice === chosen,
        empty: "empty" in choice && choice.empty && choice !== chosen,
      }))}
      onPress={({ value, href }, event) => {
        if (local !== undefined) return local.press(value, event);
        event.preventDefault();
        if (value !== chosen?.value) shared?.press(href);
      }}
      on={filter && chosen?.value !== ""}
      className={className}
    />
  );
}
