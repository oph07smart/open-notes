/**
 * Markdown <-> rich HTML conversion for the Open Notes editor.
 *
 * Notes are stored as Markdown. The rich editor renders a safe HTML view of
 * that Markdown and converts the edited HTML back to Markdown on save.
 *
 * Both functions are pure string transforms (no DOM) so they can be unit
 * tested with `node:test`.
 */

const ALLOWED_LINK = /^https?:\/\//i;

export const CHECKBOX_STYLE_UNCHECKED =
  'display:inline-block;width:14px;height:14px;border:1.5px solid #9ca3af;border-radius:4px;margin-right:8px;vertical-align:middle;text-align:center;line-height:12px;font-size:11px;color:#fff;background:transparent;';

export const CHECKBOX_STYLE_CHECKED =
  'display:inline-block;width:14px;height:14px;border:1.5px solid #EAA836;border-radius:4px;margin-right:8px;vertical-align:middle;text-align:center;line-height:12px;font-size:11px;color:#fff;background:#EAA836;';

export function renderCheckboxHtml(checked: boolean): string {
  const style = checked ? CHECKBOX_STYLE_CHECKED : CHECKBOX_STYLE_UNCHECKED;
  return `<span class="rt-checkbox" contenteditable="false" style="${style}">${checked ? '✓' : ''}</span>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function renderInline(raw: string): string {
  let text = escapeHtml(raw);
  const codeStore: string[] = [];

  // Inline code first so its contents are not re-formatted.
  text = text.replace(/`([^`]+)`/g, (_match, code: string) => {
    const index = codeStore.push(`<code>${code}</code>`) - 1;
    return `\u0000C${index}\u0000`;
  });

  // Markdown links — only http(s) URLs are allowed.
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label: string, url: string) => {
    const decoded = decodeEntities(url);
    if (!ALLOWED_LINK.test(decoded)) return match;
    return `<a href="${url}">${label}</a>`;
  });

  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  // Colored highlights: ==mint:text== etc.
  text = text.replace(
    /==(mint|green|pink|rose|purple|violet|blue|sky|yellow):([^=]+)==/gi,
    (_match, color: string, content: string) =>
      `<mark data-color="${color.toLowerCase()}">${content}</mark>`
  );
  // Plain highlight: ==text==
  text = text.replace(/==([^=]+)==/g, '<mark>$1</mark>');

  text = text.replace(/\u0000C(\d+)\u0000/g, (_match, index: string) => codeStore[Number(index)]);

  return text;
}

export function markdownToHtml(markdown: string): string {
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let listType: 'ul' | 'ol' | 'check' | null = null;

  const closeList = () => {
    if (listType === 'ul') out.push('</ul>');
    else if (listType === 'ol') out.push('</ol>');
    else if (listType === 'check') out.push('</ul>');
    listType = null;
  };

  for (const line of lines) {
    if (!line.trim()) {
      closeList();
      out.push('<p></p>');
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      out.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      continue;
    }

    const checklist = line.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/);
    if (checklist) {
      if (listType !== 'check') {
        closeList();
        out.push('<ul class="checklist">');
        listType = 'check';
      }
      const checked = checklist[1].toLowerCase() === 'x';
      out.push(
        `<li data-checked="${checked ? 'true' : 'false'}">${renderCheckboxHtml(checked)}${renderInline(
          checklist[2]
        )}</li>`
      );
      continue;
    }

    const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
    if (bullet) {
      if (listType !== 'ul') {
        closeList();
        out.push('<ul>');
        listType = 'ul';
      }
      out.push(`<li>${renderInline(bullet[1])}</li>`);
      continue;
    }

    const numbered = line.match(/^\s*(\d+)\.\s+(.*)$/);
    if (numbered) {
      if (listType !== 'ol') {
        closeList();
        out.push('<ol>');
        listType = 'ol';
      }
      out.push(`<li data-num="${numbered[1]}">${renderInline(numbered[2])}</li>`);
      continue;
    }

    closeList();
    out.push(`<p>${renderInline(line)}</p>`);
  }

  closeList();
  return out.join('\n');
}

interface HtmlNode {
  type: 'element' | 'text';
  tag?: string;
  attrs?: Record<string, string>;
  children?: HtmlNode[];
  text?: string;
}

const VOID_TAGS = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'source']);

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[name] = value;
  }
  return attrs;
}

function parseHtml(html: string): HtmlNode[] {
  const root: HtmlNode = { type: 'element', tag: 'root', children: [] };
  const stack: HtmlNode[] = [root];
  const tokenRe = /<!--[\s\S]*?-->|<\/?[a-zA-Z][^>]*>|[^<]+/g;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(html))) {
    const token = match[0];
    if (token.startsWith('<!--')) continue;

    if (token.startsWith('</')) {
      const tag = token.slice(2, -1).trim().toLowerCase();
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    if (token.startsWith('<')) {
      const selfClosing = /\/>$/.test(token);
      const inner = token.slice(1, selfClosing ? -2 : -1).trim();
      const spaceIndex = inner.search(/\s/);
      const tag = (spaceIndex === -1 ? inner : inner.slice(0, spaceIndex)).toLowerCase();
      const attrSource = spaceIndex === -1 ? '' : inner.slice(spaceIndex + 1);
      const node: HtmlNode = { type: 'element', tag, attrs: parseAttrs(attrSource), children: [] };
      stack[stack.length - 1].children!.push(node);
      if (!selfClosing && !VOID_TAGS.has(tag)) {
        stack.push(node);
      }
      continue;
    }

    stack[stack.length - 1].children!.push({ type: 'text', text: token });
  }

  return root.children!;
}

function serializeInline(node: HtmlNode): string {
  if (node.type === 'text') return decodeEntities(node.text ?? '');

  const tag = node.tag ?? '';
  const inner = (node.children ?? []).map(serializeInline).join('');

  switch (tag) {
    case 'strong':
    case 'b':
      return inner ? `**${inner}**` : '';
    case 'em':
    case 'i':
      return inner ? `*${inner}*` : '';
    case 'mark': {
      if (!inner) return '';
      const color = node.attrs?.['data-color'];
      return color ? `==${color}:${inner}==` : `==${inner}==`;
    }
    case 'code':
      return inner ? `\`${inner}\`` : '';
    case 'a': {
      const href = decodeEntities(node.attrs?.href ?? '');
      if (!ALLOWED_LINK.test(href)) return inner;
      return `[${inner}](${href})`;
    }
    case 'br':
      return '\n';
    case 'span':
      return inner;
    default:
      return inner;
  }
}

function serializeBlocks(nodes: HtmlNode[]): string {
  const lines: string[] = [];

  for (const node of nodes) {
    if (node.type === 'text') {
      const text = decodeEntities(node.text ?? '').trim();
      if (text) lines.push(text);
      continue;
    }

    const tag = node.tag ?? '';

    if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
      const level = Number(tag[1]);
      const inner = (node.children ?? []).map(serializeInline).join('').trim();
      lines.push(`${'#'.repeat(level)} ${inner}`);
      continue;
    }

    if (tag === 'p' || tag === 'div') {
      const inner = (node.children ?? []).map(serializeInline).join('');
      const parts = inner.split('\n');
      if (parts.length > 1 && parts[parts.length - 1] === '') parts.pop();
      for (const part of parts) lines.push(part);
      continue;
    }

    if (tag === 'ul' || tag === 'ol') {
      const isChecklist =
        tag === 'ul' && (node.attrs?.class ?? '').split(/\s+/).includes('checklist');
      let index = 0;
      for (const child of node.children ?? []) {
        if (child.type !== 'element' || child.tag !== 'li') continue;
        index += 1;
        const inner = (child.children ?? []).map(serializeInline).join('').trim();
        if (isChecklist) {
          const checked = child.attrs?.['data-checked'] === 'true';
          lines.push(`- [${checked ? 'x' : ' '}] ${inner}`);
        } else if (tag === 'ol') {
          const num = child.attrs?.['data-num'] ?? String(index);
          lines.push(`${num}. ${inner}`);
        } else {
          lines.push(`- ${inner}`);
        }
      }
      continue;
    }

    if (tag === 'blockquote') {
      const inner = (node.children ?? []).map(serializeInline).join('').trim();
      lines.push(`> ${inner}`);
      continue;
    }

    const inline = serializeInline(node);
    if (inline.trim()) lines.push(inline);
  }

  return lines.join('\n');
}

export function htmlToMarkdown(html: string): string {
  const cleaned = String(html ?? '')
    .replace(/<span[^>]*class="[^"]*rt-checkbox[^"]*"[^>]*>[\s\S]*?<\/span>/gi, '')
    .replace(/<input[^>]*>/gi, '');

  return serializeBlocks(parseHtml(cleaned));
}
