// Reject literal network-local destinations. DNS and redirects still require editorial review.
export function referenceURL(value) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value)) return null;
  let url;
  try { url = new URL(value); } catch { return null; }
  const host = url.hostname.replace(/\.$/, '');
  if (url.username || url.password || !/[^/]/.test(url.pathname) ||
      !host.includes('.') || host.includes(':') || /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
      /\.(localhost|local|internal|lan|home\.arpa)$/.test(host)) return null;
  return url;
}
