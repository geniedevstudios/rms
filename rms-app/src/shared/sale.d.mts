export const sale: { percent: number; codePercent: number; startsAt: number; endsAt: number; pieces: string[] };
export function saleActive(now?: number): boolean;
export function onSale(productId: string, colourwayId?: string, now?: number): boolean;
export function unitDiscountCents(price: number, percent: number): number;
export function salePrice(price: number, productId: string, colourwayId?: string, now?: number): number;
