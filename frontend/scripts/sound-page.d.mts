// Types for what the browser tests (TypeScript) read of the plain-JS rules of a sound page.
import type { BrowserContextOptions, Page } from "@playwright/test";

export const PHONE_BELOW: number;
export const AXE_TAGS: string[];
export function screenOptions(width: number): BrowserContextOptions & {
  viewport: { width: number; height: number };
  hasTouch: boolean;
  isMobile: boolean;
};
export function watchErrors(page: Page, options?: { ownStatus?: boolean }): () => string[];
export function sidewaysOverflow(): number;
export type Facts = {
  over: number;
  widest: string;
  headings: number;
  repeatedIds: string[];
  deadLinks: number;
};
export function readFacts(): Facts;
export function factLines(facts: Facts): string[];
