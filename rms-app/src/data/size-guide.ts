import chart from '../shared/size-guide.json';

export const sizeGuide = chart;
export { productSizes as sizes, sizesFor, shortSize, availableSizes, isSizeAvailable } from '../shared/product-sizes.mjs';
export { pieceColourways, resolveColourway } from '../shared/colourways.mjs';
export function sizeLabel(size: string) {
  const uk = /^UK (\d+)$/.exec(size);
  if (uk) {
    const row = chart.flatMap((group): { uk: number; us: number }[] => group.measurements).find(row => String(row.uk) === uk[1]);
    return row ? `UK ${row.uk} · US ${row.us}` : size;
  }
  const group = chart.find(group => group.size === size);
  return group ? `${group.label} · UK ${group.measurements.map(row => row.uk).join(' / ')}` : size;
}
