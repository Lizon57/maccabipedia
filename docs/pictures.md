# Pictures

Our pictures are in outside storage (T53, D198): a private Cloudflare R2 bucket holds each once, and a small Worker (`scripts/pictures-worker.mjs`) serves and resizes them. Only the logo, the symbol and the two pictures below (T110) stay in `frontend/public/`. The Cloudflare account is a temporary one for the proof of concept: a move changes settings only, never code.

## Where things are

| What | Where |
|---|---|
| The addresses | `frontend/src/lib/pictures.ts`, the only file that knows them; with no `PICTURES_URL`, pages draw what they draw for a picture we do not hold |
| `PICTURES_URL` | The Worker's address: `frontend/.env.local` (git-ignored) or the host's environment |
| Account, keys, bucket, API token | `~/.maccabipedia/r2.env`; never in the repo, a doc or a log |
| What the bucket holds | Our own pictures, and what the sync sent: a picture is there once its `send` ran. `frontend/src/lib/pictures-held.json`, name to bytes, written by the upload and the sync; the tests read it |
| `pictures/` (root, git-ignored) | Only a passing folder for files on their way; no copy is kept in the repo or on the computer |

## Pictures from the wiki (T141, T181, D199)

Player and squad photos, the pictures of tickets, season cards and posters, and the library's covers come by `/sync-live-wiki`, which only the owner starts (the skill holds the steps). Behind it, `pnpm sync-wiki` (repo root):

| Command | Does |
|---|---|
| `check` | Asks the live wiki and shows what is new, changed, lacking, gone, cannot be sent or waits for a name or a choice; sends nothing |
| `send --plan <code>` | Sends the plan that `check` showed, refused if it is another by now; stopped, it goes on |
| `--kind <name>` | `check` or `send` of one kind only, with a plan code of its own: in a long run, a change in another kind then does not refuse the restart |
| `send --kind <name> --ids <a,b>` | Sends only those of the plan, to look at the first ones |
| `clean [--send]` | Shows the synced pictures that no list names; `--send` deletes them, after a yes of its own |

- **No picture file is written to the computer:** each goes from the wiki through memory to the bucket; player and squad photos at their original size.
- **Names of photos:** `players/profiles/<name>-profile` (the English name) and `seasons/squads/<sport>-<season>-squad`, with the file's real ending. Two people of one name get our person ID in it. A name without its ending never changes, so an address survives a new photo or a corrected English name.
- **By hand:** `scripts/sync/choices.json` keeps the English names the wiki lacks, which of a player's two photos, and which season a squad file is (or "not this one"). A season is one our data has, so 1939 and 1958-60 are and 1938-39 is not.
- **The photos' lists:** `lib/player/photos.json` and `lib/season/squad-photos.json`, written by `send`; by hand only a `position`, when a face is cut (default `50% 0%`), or removing an entry. Read on the server only.
- **A photo gone from the wiki:** ours stays and `check` reports it, until the owner says otherwise.
- **A person we do not have yet** waits for the next export.
- **Player photos** are drawn in the player page's hero and the players portal's tiles.
- **Squad photos** are drawn in the players, opponents and competitions portals' banners and on the seasons page (banner and cards); the season page is T34. A card takes 480 on a phone and 800 on a sharp wide screen (T143: 30 KB in place of 62 in the middle photo).
- **A banner's focus** is set by eye per photo (`lib/season/squad-photo.ts`), else a default: look at a new one on the seasons banner, for cut heads.

### Tickets, season cards and posters (T181, T193)

Shown on the game page (T182) and in their portals (T183, T193); programmes and scarves (T187) are more items of the same kind.

- **500 KB at most** (the owner, 2027-01-01): a heavier file is stored as the widest of the wiki's own smaller copies that fits, and one with no such copy cannot be sent. Beside it a 640 wide copy, sharp in a phone's two columns; a picture no wider is both. The Worker resizes neither.
- **Names:** `collectibles/<page id>-<start of sha1>`, the small one under `collectibles/small/`. The wiki's page ID is stable through a rename and one per picture; kind, sport and season are data that may be corrected, so they are not in it. No `/banner/` in a name: the Worker would resize it.
- **A changed picture gets a new name** (D158, not `?v=`), so the Worker needed no change; the old file stays until `clean`.
- **The list:** `lib/collectibles/pictures.json`, page ID to the stored picture's file and size: what we hold, so not part of `items.json`, the wiki's snapshot. Read on the server only, through `lib/collectibles/picture.ts`.
- **`check` asks only for the items of `items.json`:** a new ticket waits for the next export.
- `clean` refuses while any list is empty, this one too before its first `send`.

### Library covers (T194)

Kind `library`, in the two sizes, names and weight limit of the collectibles (one code).

- **Folder** `library/covers/`, apart from the banner, which `clean` must not see.
- **The list:** `lib/library/covers.json`, by the item's page ID (not the file's). Read on the server only, through `lib/library/cover.ts`.
- **`check` asks only for the items of `library.json`** and takes the file each names: a new book waits for the next export.

## Our other pictures

| Command | Does |
|---|---|
| `pnpm pictures upload [--send] [--from <folder>]` | Shows what the bucket lacks; `--send` sends it. Never deletes or overwrites |
| `pnpm pictures get [--from <folder>]` | Fills the folder with the whole bucket: large, over a gigabyte once the tickets are sent |
| `pnpm pictures deploy` | Sends the Worker and prints its address |

- **A new picture that is not from the wiki:** put it in `pictures/` under its name in the bucket, upload, add the code's list line, commit `pictures-held.json`.
- **Song stills (D136):** the first YouTube video's picture, made by `frontend/scripts/song-stills.mjs` (`pnpm pictures get` first, upload after). `lib/songs/same-stills.json` is by eye: videos that share one picture, the crowd photos per organisation, weak ones hidden (`null`). Nothing is asked of YouTube at page load. As WebP they would be only 15% lighter (T125).
- **The tickets, posters and library banners** (`<name>/banner/collage.webp`, the name `tickets`, `posters` or `library`) are each one collage of our own pictures, made once and stored by hand: new items do not change them.
- **A new computer:** `frontend/.env.local` to see pictures; `r2.env` to upload, get, sync or deploy.
- **A new account:** `get` with the old settings; then the new `r2.env`, `upload --send`, `deploy`, the new `PICTURES_URL`. Once by hand: the account's Workers address name, Images' free plan, an API token (Workers Scripts: Edit) for the deploy, deleted after.

## Home-screen icon and shared link (T110)

Both are drawn from `public/maccabi-symbol.svg`, as `app/icon.svg` and `app/favicon.ico` are; a changed one gets a new file name. The owner chose the yellow ground and the stands (2026-12-30).

| File in `frontend/public/` | How it was drawn |
|---|---|
| `apple-touch-icon.png` | 180x180, the symbol 138px high on `--yellow-500` |
| `maccabipedia-share.jpg` | 1200x630 JPEG: the bucket's `songs/banner/stands-2019.webp` under a dark blue shade from the bottom, with the symbol, the name and the line "ההיסטוריה של מכבי תל אביב" |

The shared picture is not in the bucket: no page loads it, and it must work without `PICTURES_URL`.

## Sizes

| Folder | Widths the Worker makes |
|---|---|
| Banner photos and squads | 800, 1080, 1280; squads 480 too |
| Player profiles | 320 only; a wide photo instead as a 320 square cut round the face (`fit: "cover"`, `gravity: "face"`), since the card's top crop would miss it; `crop` is no good, as it never enlarges and gave a photo under 320 high as 320x281, not a square |

## Rules

- **The bucket is private** and only the Worker reads it (its public development URL stays off).
- **Only our sizes and exact addresses;** anything else is a 404. Each new picture and size counts against 5,000 free resizes a month, which a stranger must not use up. A failed resize, or over the limit, sends the stored picture (a wiki original may be up to 20 MB), kept 5 minutes.
- **After a deploy** the old Worker still answers some addresses for some seconds: a new size is a 404 there. Deploy before the site asks for it.
- **100,000 requests a day are free;** above it pictures fail until the next day, with no charge.
- **A changed picture gets a new name** (D158): browsers keep it 30 days, and the upload refuses other bytes under a held name. **Synced player and squad photos are the exception** (D199): the name stays and the address carries `?v=<first 8 of its sha1>`; a missing or old `v` is redirected to the right one before any resize.
- **Tests and the gate never reach the network:** the gate sets an empty address; the sample's site gets a local one, where the browser tests run the real Worker over a fake bucket.

## Measured (2026-12-29)

- `/songs`, largest paint: 3.0 s to 2.3 s. The stills have `content-visibility: auto` (`ui/tile/photo-ground`): the pictures' host sends all it is asked at once, so lazy loading alone fetched two shelves beside the banner's photo.
- Lazy loading alone, slow phone, largest paint: `/players` 2.4 s to 3.8 s with the tiles' photos; the basketball seasons album 4.0 to 4.2 s (over the limit), 2.0 s with `ui/late-photo`.
- Photos at opening, 390px at pixel ratio 3 (T188, 2027-01-01), from Chrome's own distance to half a screen: basketball's championship seasons 15 to 7 (553 to 350 KB), all players 17 to 8 (511 to 397 KB), the banner's two included.
- The 1080 width has a lower WebP quality (55; the others 75): at 75 it was up to a quarter heavier than our old file.
