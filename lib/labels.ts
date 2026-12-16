import JsBarcode from 'jsbarcode';
import type { DBProduct } from '@/lib/api';
import { formatPrice, parsePrice } from '@/lib/utils';

// Las impresoras térmicas de 203 dpi tienen puntos de 0.125 mm: las barras deben ser múltiplos de eso.
const BAR_MM = 0.375;
const NARROW_BAR_MM = 0.25;
const MAX_BARCODE_MM = 42;

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function barcodeSvg(code: string): string {
  const target: { encodings?: { data: string }[] } = {};
  JsBarcode(target, code, { format: 'CODE128' });
  const bits = (target.encodings ?? []).map((e) => e.data).join('');
  const bar = bits.length * BAR_MM <= MAX_BARCODE_MM ? BAR_MM : NARROW_BAR_MM;
  const rects = Array.from(bits.matchAll(/1+/g), (m) => `<rect x="${m.index}" width="${m[0].length}" height="1"/>`).join('');
  return `<svg viewBox="0 0 ${bits.length} 1" preserveAspectRatio="none" shape-rendering="crispEdges" style="width:${bits.length * bar}mm">${rects}</svg>`;
}

function labelHtml(product: DBProduct, showPrice: boolean): string {
  const price = showPrice && parsePrice(product.price) > 0 ? `<b>${formatPrice(parsePrice(product.price))}</b>` : '';
  return `<div class="label"><div class="top"><span>Perú&amp;Moda</span>${price}</div><div class="name">${escapeHtml(product.name.trim())}</div>${barcodeSvg(product.barcode)}<div class="code">${escapeHtml(product.barcode)}</div></div>`;
}

// Documento listo para imprimir: cada etiqueta es una página de 50 x 25 mm.
export function labelsDocument(labels: { product: DBProduct; quantity: number }[], showPrice: boolean): string {
  const body = labels.map(({ product, quantity }) => labelHtml(product, showPrice).repeat(quantity)).join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Etiquetas Perú&amp;Moda</title><style>
@page { size: 50mm 25mm; margin: 0; }
* { box-sizing: border-box; margin: 0; }
body { font-family: Arial, sans-serif; color: #000; background: #fff; }
.label { width: 50mm; height: 25mm; padding: 1.5mm 2.5mm 1mm; overflow: hidden; display: flex; flex-direction: column; align-items: center; break-after: page; }
.label:last-child { break-after: auto; }
.top { width: 100%; display: flex; justify-content: space-between; align-items: baseline; font-size: 7pt; font-weight: bold; }
.top b { font-size: 10pt; }
.name { width: 100%; font-size: 7.5pt; line-height: 1.1; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin: 0.6mm 0 1mm; flex-shrink: 0; }
svg { flex: 1; min-height: 0; display: block; }
.code { font-size: 7pt; letter-spacing: 0.3mm; margin-top: 0.5mm; }
</style></head><body>${body}</body></html>`;
}
