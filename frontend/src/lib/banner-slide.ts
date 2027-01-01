// What a portal's banner is given (`components/ui/banner/`): data only, the same for every portal.

/** `focus` is the part of the photo kept in view (`object-position`); `focusWide` replaces it from
 * 48rem. */
export type BandPhoto = { src: string; srcSet: string; focus: string; focusWide?: string };

export type BannerSlide = {
  key: string;
  title: string;
  text: string;
  /** Null: there is no list to lead to, and no button is drawn. */
  button: string | null;
  /** Where the button goes: an address, made by `paths`. */
  href: string;
  /** Null: we have no address of pictures, and the band keeps its ground. */
  photo: BandPhoto | null;
  /** The photographer's credit, when the picture carries one at its bottom edge (hidden by the crop). */
  credit: string | null;
};
