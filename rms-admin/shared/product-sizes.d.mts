export const productSizes: string[];
export function availableSizes(product: { availableSizes?: string[] }): string[];
type PreorderPiece = { preorder?: "now" | "sold-out"; preorderDays?: number; leadDays?: number } | null | undefined;
type SizedWay = { availableSizes?: string[]; stock?: { size: string; left: number }[] };
export const defaultPreorderDays: number;
export function preorderMode(piece: PreorderPiece): "" | "now" | "sold-out";
export function preorderDays(piece: PreorderPiece): number;
export function isPreorder(piece: PreorderPiece, way: SizedWay | null | undefined, size: string): boolean;
export function isSizeAvailable(product: SizedWay, size: string, piece?: PreorderPiece): boolean;
