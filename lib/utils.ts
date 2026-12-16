export const CAP_SIZES = ['S/M', 'M/L', 'L/XL'];

// Fecha (AAAA-MM-DD) en hora de Perú, UTC-5 todo el año.
export function peruDate(date: string | Date = new Date()): string {
  return new Date(new Date(date).getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function parsePrice(price: string): number {
  // Toma el primer número, así "S/. 20" es 20 y no 0.20.
  return parseFloat(price.replace(/,/g, '').match(/\d+(\.\d+)?/)?.[0] ?? '') || 0;
}

export function formatPrice(amount: number): string {
  return `S/ ${amount.toFixed(2).replace(/\.00$/, '')}`;
}

const ACCENTS: Record<string, string> = {
  á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ñ: 'n', ü: 'u',
};

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .split('')
    .map((char) => ACCENTS[char] ?? char)
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}
