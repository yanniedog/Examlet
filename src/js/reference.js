// Reject literal network-local destinations. DNS and redirects still require editorial review.
export function referenceURL(value) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value)) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  const host = url.hostname.replace(/\.$/, '');
  if (url.username || url.password || !/[^/]/.test(url.pathname) ||
      host === 'home.arpa' || !host.includes('.') || host.includes(':') || /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
      /(^|\.)(localhost|local|internal|lan|test|invalid|alt|example|example\.(org|net|com)|onion|home|home\.arpa)$/.test(host)) return null;
  return url;
}
