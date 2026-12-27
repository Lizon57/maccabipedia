// Where our pictures are served from (T50, D130, T86). Every picture address goes through these
// functions, so moving the pictures to outside storage (T53) changes this file and no component.

/** The address of a song picture, by its path inside `public/songs/` (`stills/<id>.jpg`). */
export function pictureUrl(path: string): string {
  return `/songs/${path}`;
}

/** The address of a titles banner photo, by its file name inside `public/titles/banner/` (T75). */
export function titlesPhotoUrl(file: string): string {
  return `/titles/banner/${file}`;
}

/** The address of a player's photo, by its file name inside `public/players/photos/`. */
export function playerPhotoUrl(file: string): string {
  return `/players/photos/${file}`;
}

/** The address of a players banner photo, by its file name inside `public/players/banner/` (T44). */
export function playersBannerUrl(file: string): string {
  return `/players/banner/${file}`;
}
