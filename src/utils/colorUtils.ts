/**
 * Maps Vietnamese / English hardware color names from backend SKUs
 * to accurate hex swatches for ProductCard and VariantSelector.
 */
export function resolveColorHex(colorName?: string): string {
  const raw = (colorName || '').trim().toLowerCase();
  if (!raw) return '#94a3b8';

  // Specific Apple / flagship titanium & finish names first
  if (raw.includes('sa mạc') || raw.includes('desert')) return '#c9a98d';
  if (raw.includes('titan tự nhiên') || raw.includes('natural')) return '#b8b2a6';
  if (raw.includes('titan xanh') || raw.includes('xanh titan')) return '#3b556e';
  if (raw.includes('titan trắng') || raw.includes('trắng') || raw.includes('white') || raw.includes('starlight')) {
    return '#f3f4f6';
  }
  if (raw.includes('titan đen') || raw.includes('đen') || raw.includes('black') || raw.includes('midnight') || raw.includes('obsidian')) {
    return '#1c1e21';
  }
  if (raw.includes('bạc') || raw.includes('silver')) return '#d1d5db';
  if (raw.includes('xám') || raw.includes('gray') || raw.includes('grey') || raw.includes('graphite') || raw.includes('space')) {
    return '#6b7280';
  }
  if (raw.includes('xanh dương') || raw.includes('xanh biển') || raw.includes('xanh lam') || raw.includes('blue') || raw.includes('navy') || raw.includes('ultramarine')) {
    return '#2563eb';
  }
  if (raw.includes('xanh ngọc') || raw.includes('teal') || raw.includes('cyan') || raw.includes('mint')) {
    return '#0d9488';
  }
  if (raw.includes('xanh lá') || raw.includes('xanh rêu') || raw.includes('lục') || raw.includes('green')) {
    return '#2f6f4e';
  }
  if (raw.includes('xanh')) return '#2563eb';
  if (raw.includes('tím') || raw.includes('purple') || raw.includes('violet') || raw.includes('lavender')) {
    return '#7c3aed';
  }
  if (raw.includes('hồng') || raw.includes('pink') || raw.includes('rose')) return '#ec4899';
  if (raw.includes('vàng') || raw.includes('gold') || raw.includes('yellow') || raw.includes('champagne')) {
    return '#e5b94c';
  }
  if (raw.includes('đỏ') || raw.includes('red') || raw.includes('crimson')) return '#dc2626';
  if (raw.includes('cam') || raw.includes('orange') || raw.includes('coral')) return '#ea580c';
  if (raw.includes('nâu') || raw.includes('brown') || raw.includes('bronze')) return '#785233';
  if (raw.includes('kem') || raw.includes('be') || raw.includes('beige') || raw.includes('cream')) {
    return '#e7dec8';
  }

  return '#94a3b8';
}
