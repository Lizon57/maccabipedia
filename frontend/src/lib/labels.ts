import type { Sport } from "./api/types";

// Exhaustive over the generated union: tsc fails when the API adds a sport.
export const SPORT_LABEL: Record<Sport, string> = {
  football: "כדורגל",
  basketball: "כדורסל",
  volleyball: "כדורעף",
};
