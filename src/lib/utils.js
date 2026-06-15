export function formatPriceMRP(n) {
  const num = Number(n);
  if (num >= 100000) return '₹' + (num / 100000).toFixed(2).replace(/\.?0+$/, '') + ' L';
  return '₹' + num.toLocaleString('en-IN');
}

export function isVideoUrl(url) {
  if (!url) return false;
  return url.includes('.mp4') || url.includes('.webm') || url.includes('.ogg') || url.startsWith('data:video');
}

export function slugify(s) {
  return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
