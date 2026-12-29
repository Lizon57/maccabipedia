// The wiki's words for how far a competition went (`מקום 3`, `גמר`, `חצי גמר`).

/** The stage without the wiki's closing "*", which points at a note we show elsewhere or not at all. */
export function plainStage(stage: string): string {
  return stage.replace(/\s*\*+$/, "");
}

/** The stage where nothing beside it says it is the league's: "מקום 3 בליגה", "גמר הליגה". One that
 * names the playoff ("רבע גמר פלייאוף") says so already. */
export function leagueStageText(stage: string): string {
  const plain = plainStage(stage);
  if (plain.includes("פלייאוף")) return plain;
  if (/^מקום \S+/.test(plain)) return plain.replace(/^מקום \S+/, "$& בליגה");
  return `${plain} הליגה`;
}
