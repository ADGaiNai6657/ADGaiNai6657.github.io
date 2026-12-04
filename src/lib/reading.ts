import { messages } from '../i18n/messages';

interface ReadingNode {
  type: string;
  value?: string;
  children?: ReadingNode[];
}

interface MarkdownFile {
  data: { astro?: { frontmatter?: Record<string, unknown> } };
}

function collectProse(node: ReadingNode, prose: string[]) {
  if (node.type === 'text' && node.value) prose.push(node.value);
  for (const child of node.children ?? []) collectProse(child, prose);
}

export function remarkReadingMinutes() {
  return (tree: ReadingNode, file: MarkdownFile) => {
    const frontmatter = file.data.astro?.frontmatter;
    if (!frontmatter) return;

    // Code, math, image alt text and MDX expressions are separate syntax nodes.
    const prose: string[] = [];
    collectProse(tree, prose);
    const text = prose.join(' ');
    const han = text.match(/\p{Script=Han}/gu)?.length ?? 0;
    const latin = text.match(/[\p{Script=Latin}\p{Mark}]+/gu)?.length ?? 0;
    frontmatter.readingMinutes = Math.max(1, Math.ceil(han / 400 + latin / 200));
  };
}

interface HtmlNode {
  properties?: { className?: string[]; tabIndex?: number; role?: string; ariaLabel?: string };
  children?: HtmlNode[];
}

export function rehypeScrollableMath() {
  function markFormula(node: HtmlNode, insideDisplay: boolean) {
    const properties = node.properties;
    const display = properties?.className?.includes('katex-display') ?? false;
    if (properties && (display || (!insideDisplay && properties.className?.includes('katex')))) {
      properties.tabIndex = 0;
      properties.role = 'group';
      properties.ariaLabel = display ? messages.content.displayFormula : messages.content.inlineFormula;
    }
    for (const child of node.children ?? []) markFormula(child, insideDisplay || display);
  }

  return (tree: HtmlNode) => markFormula(tree, false);
}
