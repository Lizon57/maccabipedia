// The typed text of a search as a key (T50): the TypeScript twin of `match_key` in
// `backend/src/maccabipedia/text/names.py`, which makes the `search` text of every song row. The two
// must give the same key for the same text: `backend/tests/text/match_key_cases.json` is read by a
// test on each side. Entities are not handled: nobody types them.

const SINGLE_QUOTES = /[\u05f3\u2019\u2018\u201b\u02bc\u00b4`]/g;
const DOUBLE_QUOTES = /[\u05f4\u201d\u201c\u201f\u2033]/g;
// Hebrew points and cantillation marks, as in the back end.
const NIQQUD = /[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4-\u05c7]/g;

const collapse = (text: string): string => text.replace(/\s+/g, " ").trim();

export function searchKey(text: string): string {
  let key = text.replace(SINGLE_QUOTES, "'").replace(DOUBLE_QUOTES, '"').replaceAll("''", '"');
  key = collapse(key.replaceAll("_", " ").normalize("NFC"));
  key = key.normalize("NFD").replace(NIQQUD, "").normalize("NFC");
  key = key.replaceAll("'", "").replaceAll('"', "");
  return collapse(key).toLowerCase();
}
