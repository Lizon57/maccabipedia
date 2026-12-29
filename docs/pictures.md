# Pictures

Our pictures are in outside storage (T53, D198): a private Cloudflare R2 bucket holds each once, and a small Worker (`scripts/pictures-worker.mjs`) serves it and makes the banner widths. Only the logo and the symbol stay in `frontend/public/`. The Cloudflare account is a temporary one for the proof of concept: a move changes settings only, never code.

## Where things are

| What | Where |
|---|---|
| The addresses | `frontend/src/lib/pictures.ts`, the only file that knows them; with no `PICTURES_URL`, pages draw what they draw for a picture we do not hold |
| `PICTURES_URL` | The Worker's address: `frontend/.env.local` (git-ignored) or the host's environment |
| Account, keys, bucket, API token | `~/.maccabipedia/r2.env`; never in the repo, a doc or a log |
| What the bucket holds | `frontend/src/lib/pictures-held.json`, name to bytes, written by the upload; the tests read it |
| `pictures/` (root, git-ignored) | Only a passing folder for files on their way; no copy is kept in the repo or on the computer |

## Commands (repo root)

| Command | Does |
|---|---|
| `pnpm pictures upload [--send] [--from <folder>]` | Shows what the bucket lacks; `--send` sends it. Never deletes or overwrites |
| `pnpm pictures get [--from <folder>]` | Fills the folder from the bucket |
| `pnpm pictures deploy` | Sends the Worker and prints its address |

- **A new picture:** put it in `pictures/` under its name in the bucket (`players/photos/<person id>.webp`), upload, add the code's list line, commit `pictures-held.json`.
- **Player photos (T86, D166):** WebP, at most 40 KB (a test checks), listed by hand in `lib/player/photos.json` (`position` only when a face is cut; default `50% 0%`); read on the server only, so the list never reaches the browser.
- **Song stills (D136):** the first YouTube video's picture, made by `frontend/scripts/song-stills.mjs` (`pnpm pictures get` first, upload after). `lib/songs/same-stills.json` is by eye: videos that share one picture, the crowd photos per organisation, weak ones hidden (`null`). Nothing is asked of YouTube at page load.
- **A new computer:** `frontend/.env.local` to see pictures; `r2.env` to upload, get or deploy.
- **A new account:** `get` with the old settings; then the new `r2.env`, `upload --send`, `deploy`, the new `PICTURES_URL`. Once by hand: the account's Workers address name, Images' free plan, an API token (Workers Scripts: Edit) for the deploy, deleted after.

## Rules

- **The bucket is private** and only the Worker reads it (its public development URL stays off).
- **Only our widths (800, 1080, 1280, banner photos) and exact addresses;** anything else is a 404. Each new picture and width counts against 5,000 free resizes a month, which a stranger must not use up. A failed resize, or over the limit, sends the stored picture (up to 3.5 MB), kept 5 minutes.
- **100,000 requests a day are free;** above it pictures fail until the next day, with no charge.
- **A changed picture gets a new name** (D158): browsers keep it 30 days, and the upload refuses other bytes under a held name.
- **Tests and the gate never reach the network:** the gate sets an empty address; the sample's site gets a local one, where the browser tests run the real Worker over a fake bucket.

## Measured (2026-12-29)

- `/songs`, largest paint: 3.0 s to 2.3 s. The stills have `content-visibility: auto` (`ui/song-card`): the pictures' host sends all it is asked at once, so lazy loading alone fetched two shelves beside the banner's photo.
- The 1080 width has a lower WebP quality (55; the others 75): at 75 it was up to a quarter heavier than our old file.
