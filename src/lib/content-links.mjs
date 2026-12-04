import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'parse5';
import { sectionPaths } from '../i18n/messages.ts';
import { prefixSitePath } from './urls.ts';

// The origin is only a URL parser base. This check never makes network requests.
const localOrigin = 'https://build.invalid';

function walk(node, callback) {
  callback(node);
  for (const child of node.childNodes ?? []) walk(child, callback);
}

function attribute(node, name) {
  return node.attrs?.find((item) => item.name === name)?.value;
}

function localTarget(href) {
  return !/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href);
}

function rootedLink(href, base) {
  const [path] = href.split(/[?#]/, 1);
  const bareBase = base.slice(0, -1);
  // A primary section name takes precedence if it matches the repository name.
  if (Object.values(sectionPaths).some((section) => section === path || section === path + '/')) {
    return prefixSitePath(href, base);
  }
  if (path === bareBase) return base + href.slice(path.length);
  return path.startsWith(base) ? href : prefixSitePath(href, base);
}

export function rehypeSiteLinks({ base }) {
  function normalize(node) {
    if (node.tagName === 'a') {
      const href = node.properties?.href;
      if (typeof href === 'string' && href.startsWith('/') && localTarget(href)) {
        node.properties.href = rootedLink(href, base);
        node.properties.dataContentLinkResolved = '';
      }
    }
    for (const child of node.children ?? []) normalize(child);
  }
  return normalize;
}

async function fileType(path) {
  try {
    return await stat(path);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return undefined;
    throw error;
  }
}

export function contentLinks(base) {
  return {
    name: 'site-content-links',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        const output = fileURLToPath(dir);
        const pages = new Map();
        const errors = [];
        const updates = new Map();

        async function readPage(file) {
          if (!pages.has(file)) {
            const text = await readFile(file, 'utf8');
            const html = parse(text, { sourceCodeLocationInfo: true });
            const anchors = new Set();
            const links = [];
            walk(html, (node) => {
              const id = attribute(node, 'id') ?? (node.tagName === 'a' ? attribute(node, 'name') : undefined);
              if (id) anchors.add(id);
              if (attribute(node, 'data-content-links') === undefined) return;
              walk(node, (child) => {
                const href = child.tagName === 'a' ? attribute(child, 'href') : undefined;
                const location = child.sourceCodeLocation?.attrs?.href;
                if (href !== undefined && location) {
                  links.push({
                    href,
                    location,
                    resolved: attribute(child, 'data-content-link-resolved') !== undefined,
                  });
                }
              });
            });
            pages.set(file, { text, anchors, links });
          }
          return pages.get(file);
        }

        for (const section of ['blog', 'research', 'project']) {
          const entries = await readdir(resolve(output, section), { withFileTypes: true });
          for (const entry of entries.filter((item) => item.isDirectory())) {
            const path = `${section}/${entry.name}/index.html`;
            const file = resolve(output, path);
            if (!(await fileType(file))?.isFile()) continue;
            const current = `${base}${section}/${encodeURIComponent(entry.name)}/`;
            const { text, links } = await readPage(file);
            let rewritten = text;
            for (const { href, location, resolved } of links.toReversed()) {
              const trimmed = href.trim();
              if (!localTarget(trimmed)) continue;
              try {
                const original = trimmed.startsWith('/') && !resolved ? rootedLink(trimmed, base) : trimmed;
                const url = new URL(original, localOrigin + current);
                if (url.origin !== localOrigin || !url.pathname.startsWith(base)) throw new Error('outside the site base');
                const targetPath = resolve(output, decodeURIComponent(url.pathname.slice(base.length)));
                if (targetPath !== resolve(output) && !targetPath.startsWith(resolve(output) + sep)) {
                  throw new Error('outside the output directory');
                }
                const info = await fileType(targetPath);
                const target = info?.isDirectory() ? resolve(targetPath, 'index.html') : targetPath;
                if (!(await fileType(target))?.isFile()) throw new Error('target does not exist');

                const hash = decodeURIComponent(url.hash.slice(1)).split(':~:')[0];
                if (hash && target.endsWith('.html') && !(await readPage(target)).anchors.has(hash)) {
                  throw new Error(`anchor "#${hash}" does not exist`);
                }

                const rewrittenHref = info?.isDirectory() && !url.pathname.endsWith('/')
                  ? `${url.pathname}/${url.search}${url.hash}`
                  : original;
                if (rewrittenHref !== href) {
                  const escaped = rewrittenHref.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
                  rewritten = rewritten.slice(0, location.startOffset) + `href="${escaped}"` + rewritten.slice(location.endOffset);
                }
              } catch (error) {
                errors.push(`${relative(output, file)}: "${href}" (${error.message})`);
              }
            }
            if (rewritten !== text) updates.set(file, rewritten);
          }
        }

        if (errors.length) throw new Error(`Broken content links:\n${errors.join('\n')}`);
        await Promise.all([...updates].map(([file, html]) => writeFile(file, html)));
      },
    },
  };
}
