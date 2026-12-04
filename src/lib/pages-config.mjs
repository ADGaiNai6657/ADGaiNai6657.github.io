export function resolvePagesConfig({ PAGES_REPOSITORY, PAGES_SITE, PAGES_BASE }) {
  const [owner, repository] = PAGES_REPOSITORY?.split('/') ?? [];
  const accountSite = owner && repository ? `${owner.toLowerCase()}.github.io` : undefined;
  const repositoryBase = accountSite && repository.toLowerCase() !== accountSite
    ? `/${repository}/`
    : '/';

  const site = PAGES_SITE ? new URL(PAGES_SITE) : accountSite ? new URL(`https://${accountSite}`) : undefined;
  if (site && (!['http:', 'https:'].includes(site.protocol) || site.href !== `${site.origin}/`)) {
    throw new Error('PAGES_SITE must be a bare HTTP(S) origin.');
  }

  // configure-pages returns an empty base_path for a site at its origin root.
  const value = PAGES_BASE || (PAGES_SITE ? '/' : repositoryBase);
  const baseSegments = value.split('/').filter(Boolean);
  if (baseSegments.some((segment) => !/^[\w.~%-]+$/.test(segment) || segment === '.' || segment === '..')) {
    throw new Error('PAGES_BASE must be a URL path.');
  }

  return { site: site?.origin, base: baseSegments.length ? `/${baseSegments.join('/')}/` : '/' };
}
