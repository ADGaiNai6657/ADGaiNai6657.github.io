import { fileURLToPath } from 'node:url';
import { close, createIndex } from 'pagefind';

export function pagefind() {
  return {
    name: 'site-pagefind',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        try {
          const { index, errors } = await createIndex();
          if (!index || errors.length) throw new Error(errors.join('\n') || 'Pagefind index is unavailable.');

          const indexed = await index.addDirectory({
            path: fileURLToPath(dir),
            glob: '{blog,research,project}/*/index.html',
          });
          if (indexed.errors.length) throw new Error(indexed.errors.join('\n'));

          const output = await index.writeFiles({ outputPath: fileURLToPath(new URL('pagefind/', dir)) });
          if (output.errors.length) throw new Error(output.errors.join('\n'));
          logger.info(`Indexed ${indexed.page_count} detail pages.`);
        } finally {
          await close();
        }
      },
    },
  };
}
