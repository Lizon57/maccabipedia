// Short player names for the boxscore (T15): the timeline's goal labels and the bench line print
// a surname ("פריצה"), the tables the full name.

/** The wiki's disambiguator, a trailing "(החלוץ)", is not part of the name: "טל בן חיים (החלוץ)". */
export function stripDisambiguator(name: string): string {
  return name.replace(/\s*\([^()]*\)\s*$/, "").trim();
}

/** A shown name with its disambiguator set off by a space: "אלי כהן(החיפאי)" is shown
 * "אלי כהן (החיפאי)". Display only; the data keeps the wiki's spelling. */
export function spaceBeforeParen(name: string): string {
  return name.replace(/(\S)\(/g, "$1 (");
}

/** The surname: the last word of the name without its disambiguator. */
export function surname(name: string): string {
  const words = stripDisambiguator(name).split(/\s+/).filter(Boolean);
  return words[words.length - 1] ?? name.trim();
}

// Two spellings of one name compare equal: NFC, and the apostrophe look-alikes (׳ ’ ') as one.
// Only for deciding whether two surnames collide; what is shown is the name as the data has it.
function surnameKey(name: string): string {
  return surname(name).normalize("NFC").replace(/[׳’']/g, "'");
}

/**
 * The short form of every name of one game, in order. A name shows as its surname, unless two
 * different players of the game (either team) share it: then those show their full names, the
 * disambiguator included, so the labels stay apart ("שלומי אזולאי" and "שלומי אזולאי (החלוץ)").
 * The same full name twice is one player (or one placeholder) and keeps its surname.
 */
export function shortNames(names: string[]): string[] {
  const fullBySurname = new Map<string, Set<string>>();
  for (const name of names) {
    const key = surnameKey(name);
    const set = fullBySurname.get(key) ?? new Set<string>();
    set.add(name.normalize("NFC").trim());
    fullBySurname.set(key, set);
  }
  return names.map((name) => {
    const shared = (fullBySurname.get(surnameKey(name))?.size ?? 0) > 1;
    return shared ? spaceBeforeParen(name.trim()) : surname(name);
  });
}
