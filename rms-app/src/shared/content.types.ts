export type Media = {
  id: string;
  name: string;
  url: string;
  type: "image" | "video";
  alt: string;
  size: number;
  createdAt: string;
};
/** `preorder`: ticked with no quantity entered, so this size is always a pre-order (made and left are 0). */
export type SizeStock = { size: string; made: number; left: number; preorder?: true };
export type Colourway = {
  id: string;
  color: string;
  swatch: string;
  /** A photo for the colour button, such as a fabric close-up. Wins over `swatch`. */
  swatchImage?: string;
  image: string;
  hoverImage?: string;
  gallery?: string[];
  availableSizes?: string[];
  stock?: SizeStock[];
};
export type Product = {
  availableSizes?: string[];
  stock?: SizeStock[];
  colourways?: Colourway[];
  id: string;
  /** Earlier handles of a renamed piece; the storefront redirects them to `id`. */
  previousIds?: string[];
  name: string;
  category: "Pants" | "Tops" | "Two piece" | "Skirts" | "Dresses";
  price: number;
  color: string;
  swatch: string;
  image: string;
  hoverImage?: string;
  gallery?: string[];
  description: string;
  fabric: string;
  careInstructions?: string;
  tag?: string;
  leadDays?: number;
  /** Ready to wear only. "now": take orders before it's made. "sold-out": sizes that run out switch to pre-order. */
  preorder?: "now" | "sold-out";
  /** Roughly how long pre-orders take to ship. */
  preorderDays?: number;
  /** "uk": sizes are UK 6–22 numbers instead of S–XXL. */
  sizing?: "uk";
  newArrival?: boolean;
  bestSeller?: boolean;
  featured?: boolean;
  status: "active" | "draft";
};
/** A part of a journal story after the opening text: more writing, a photograph or a video. */
export type JournalSection =
  | { id: string; type: "text"; text: string }
  | { id: string; type: "image" | "video"; src: string; alt: string; caption?: string };
export type Journal = {
  id: string;
  title: string;
  label: string;
  excerpt: string;
  image: string;
  hover: string;
  alt: string;
  body: string;
  /** Shown in order after `body`. Older stories have none. */
  sections?: JournalSection[];
  status: "published" | "draft";
  featured: boolean;
  readMinutes: number;
};
export type Collection = {
  id: string;
  label: string;
  image: string;
  imageAlt: string;
  title: { text: string; emphasis?: boolean }[];
  description: string[];
  productIds: string[];
  statement?: {
    eyebrow: string;
    lines: { text: string; emphasis?: boolean; break?: boolean }[];
  };
  status: "published" | "draft";
};
export type PromoCode = {
  code: string;
  type: "percentage" | "fixed";
  value: number;
  minimumSpend: number;
  expiresOn: string;
  active: boolean;
  /** Piece ids the code is limited to; absent means every piece in the bag. */
  pieces?: string[];
  /** Most paid orders that can use the code in total; absent means no limit. */
  maxUses?: number;
  /** Most paid orders one email can use the code on; absent means no limit. */
  maxPerCustomer?: number;
};
export type PromotionAdvert = {
  enabled: boolean;
  title: string;
  message: string;
  buttonLabel: string;
  buttonHref: string;
  image: string;
  imageAlt: string;
  /** Pop-ups only: the small title bar above it. Missing means "An invitation from RMS"; empty hides the bar. */
  topLine?: string;
  /** Pop-ups only: a small cut-out picture (from the media library) tucked into a bottom corner. */
  cornerImage?: string;
  /** Which bottom corner; missing means the left. */
  cornerSide?: "left" | "right";
};
/** A percent off chosen pieces for whole days in Ghana time (YYYY-MM-DD). */
export type Sale = {
  id: string;
  name: string;
  percent: number;
  startsOn: string;
  endsOn: string;
  /** A piece id covers every colour; "pieceId/colourwayId" covers one colour. */
  pieces: string[];
  active: boolean;
};
/** Gift cards sold on /gift-cards. Amounts are whole cedis. */
export type GiftCardSettings = {
  enabled: boolean;
  amounts: number[];
  image: string;
  imageAlt: string;
};
export type Promotions = {
  codes: PromoCode[];
  sales?: Sale[];
  banner: PromotionAdvert;
  /** The first pop-up. */
  popup: PromotionAdvert;
  /** Further pop-ups. The shop shows one pop-up per visit, taking turns between those switched on. */
  morePopups?: (PromotionAdvert & { id: string })[];
};
/** A seasonal look for the shop: ribbon bar, wrapped homepage photo, and drifting stars with bows or hearts. */
export type FestiveLook = {
  season: "christmas" | "valentine";
  enabled: boolean;
  /** Shown from the start of `from` to the end of `until`, Ghana time (YYYY-MM-DD). */
  from: string;
  until: string;
};
export type FilmCopy = {
  eyebrow: string;
  title: string;
  description: string;
  buttonLabel: string;
  note: string;
  caption: string;
};
export type Editorial = {
  eyebrow: string;
  title: string;
  description: string;
  buttonLabel: string;
  buttonHref: string;
  caption: string;
  mark: string;
};
export type Content = {
  promotions?: Promotions;
  editorial?: Editorial;
  films?: { home: FilmCopy; about: FilmCopy };
  hero: {
    eyebrow: string;
    title: string;
    description: string;
    buttonLabel: string;
    buttonHref: string;
    caption: string;
    interval: number;
    slides: { id: string; src: string; alt: string; type: "image" | "video" }[];
  };
  slots: {
    id: string;
    label: string;
    group: string;
    src: string;
    alt: string;
    description: string;
  }[];
  /** Photographs and videos in the gallery just before the founder story on Our world. No type means an image. */
  aboutGallery?: { id: string; src: string; alt: string; type?: "image" | "video" }[];
  giftCards?: GiftCardSettings;
  festive?: FestiveLook[];
  categoryCards: {
    id: string;
    title: string;
    subtitle: string;
    image: string;
    hover: string;
    to: string;
  }[];
  products: Product[];
  customDesigns: Product[];
  collections: Collection[];
  journals: Journal[];
};
export type Activity = { id: string; at: string; message: string };
export type AdminState = {
  draft: Content;
  published: Content;
  media: Media[];
  revision: number;
  publishedRevision: number;
  publishedAt: string | null;
  activity: Activity[];
};
