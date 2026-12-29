// A record as a card says it (T09, T58): the bar's parts and the same in words. Pure.
import type { SeasonRecord } from "./api/types";
import { drawsText, lossesText, winsText } from "./labels";

export type ResultPart = { key: "win" | "draw" | "loss"; grow: number };

/** The parts of the bar, only those with games; the words leave out a draw that never was. */
export function resultParts(record: SeasonRecord): { parts: ResultPart[]; words: string[] } {
  const all = [
    { key: "win" as const, grow: record.wins, text: winsText(record.wins) },
    { key: "draw" as const, grow: record.draws, text: drawsText(record.draws) },
    { key: "loss" as const, grow: record.losses, text: lossesText(record.losses) },
  ];
  return {
    parts: all.flatMap(({ key, grow }) => (grow > 0 ? [{ key, grow }] : [])),
    words: all.filter(({ key, grow }) => key !== "draw" || grow > 0).map(({ text }) => text),
  };
}
