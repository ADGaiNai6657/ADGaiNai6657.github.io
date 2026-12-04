export function prefixSitePath(path: string, base: string): string {
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

export function sitePath(path: string): string {
  return prefixSitePath(path, import.meta.env.BASE_URL);
}
