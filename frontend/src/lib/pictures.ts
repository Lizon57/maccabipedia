// Where our pictures are served from (T50, D130). Every picture address goes through this one
// function, so moving the pictures to outside storage (T53) changes this file and no component.

/** The address of a picture, by its path inside `public/songs/` (`stills/<id>.jpg`). */
export function pictureUrl(path: string): string {
  return `/songs/${path}`;
}
