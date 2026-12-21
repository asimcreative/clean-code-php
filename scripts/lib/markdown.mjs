// Small, dependency-free Markdown helpers shared by the check and lint scripts.

/**
 * Splits Markdown into lines and marks which ones belong to fenced code.
 * Returns the original lines, the prose with code blanked out (line numbers kept),
 * a per-line "is code" flag and whether a fence was left open at the end.
 *
 * @param {string} markdown
 */
export function scan(markdown) {
  const lines = normalize(markdown).split('\n');
  const prose = [];
  const inCode = [];
  let fence = null;
  for (const line of lines) {
    const marker = line.match(/^\s*(```+|~~~+)/);
    if (fence) {
      inCode.push(true);
      prose.push('');
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !line.trim().slice(marker[1].length).trim()) {
        fence = null;
      }
      continue;
    }
    if (marker) {
      fence = marker[1];
      inCode.push(true);
      prose.push('');
      continue;
    }
    inCode.push(false);
    prose.push(line.replace(/(`+)[\s\S]*?\1/g, ''));
  }
  return { lines, prose, inCode, unclosedFence: fence !== null };
}

/** Converts CRLF line endings to LF. */
export function normalize(markdown) {
  return markdown.replace(/\r\n/g, '\n');
}

/**
 * GitHub-style heading slug: lower case, punctuation removed, spaces to hyphens.
 *
 * @param {string} heading
 */
export function slugify(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
    .replace(/ /g, '-');
}

/**
 * Plain text of a heading as GitHub uses it for the slug: inline code keeps its
 * text, links keep their label, and paired `*` / `**` emphasis markers outside
 * code are removed. Underscores are kept: they are part of PHP names such as
 * `__clone` far more often than they are emphasis in these headings.
 *
 * @param {string} raw
 */
export function headingText(raw) {
  return raw
    .split(/(`[^`]*`)/)
    .map((part) => {
      if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) return part.slice(1, -1);
      return part
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/\*(\S(?:.*?\S)?)\*/g, '$1');
    })
    .join('');
}

/**
 * Returns the ATX headings outside code blocks, with their level, plain text and
 * unique slug (GitHub appends -1, -2, ... to repeated slugs).
 *
 * @param {string} markdown
 * @returns {{ level: number, text: string, slug: string, line: number }[]}
 */
export function headings(markdown) {
  const { lines, inCode } = scan(markdown);
  const seen = new Map();
  const out = [];
  lines.forEach((line, i) => {
    if (inCode[i]) return;
    const match = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!match) return;
    const text = headingText(match[2]);
    const base = slugify(text);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    out.push({ level: match[1].length, text, slug: count === 0 ? base : `${base}-${count}`, line: i + 1 });
  });
  return out;
}

/**
 * Returns every relative link target in the prose, with its 1-based line number.
 * Absolute URLs (http:, mailto:, //host) are skipped.
 *
 * @param {string} markdown
 * @returns {{ target: string, line: number }[]}
 */
export function relativeLinks(markdown) {
  const { prose } = scan(markdown);
  const linkRe = /!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
  const out = [];
  prose.forEach((text, i) => {
    for (const match of text.matchAll(linkRe)) {
      const target = match[1];
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('//')) continue;
      out.push({ target, line: i + 1 });
    }
  });
  return out;
}

/**
 * Extracts fenced code blocks. When `language` is given only blocks in that
 * language (the first word of the info string, case-insensitive) are returned.
 *
 * @param {string} markdown
 * @param {string} [language]
 * @returns {{ language: string, line: number, code: string }[]}
 */
export function codeBlocks(markdown, language) {
  const blocks = [];
  const lines = normalize(markdown).split('\n');
  let current = null;
  let fence = null;
  lines.forEach((line, i) => {
    if (!fence) {
      // The language is the first word of the info string; more words may follow ("```php title").
      const open = line.match(/^\s*(```+|~~~+)\s*([^\s`]*)/);
      if (open) {
        fence = open[1];
        current = { language: open[2].toLowerCase(), line: i + 1, code: [] };
      }
      return;
    }
    const close = line.match(/^\s*(```+|~~~+)\s*$/);
    if (close && close[1][0] === fence[0] && close[1].length >= fence.length) {
      if (!language || current.language === language.toLowerCase()) {
        blocks.push({ language: current.language, line: current.line, code: current.code.join('\n') });
      }
      fence = null;
      current = null;
      return;
    }
    current.code.push(line);
  });
  return blocks;
}

/**
 * Finds numbered practices (`### 12. Title`) and splits the chapter into one
 * body per practice. Each body line carries a flag telling whether it is code.
 *
 * @param {string} markdown
 */
export function practices(markdown) {
  const { lines, inCode } = scan(markdown);
  const found = [];
  lines.forEach((line, i) => {
    if (inCode[i]) return;
    const match = line.match(/^###\s+(\d+)\.\s+(.+)$/);
    if (match) found.push({ number: Number(match[1]), title: match[2].trim(), start: i });
  });
  return found.map((practice, index) => {
    const end = index + 1 < found.length ? found[index + 1].start : lines.length;
    const body = [];
    for (let i = practice.start + 1; i < end; i += 1) body.push({ text: lines[i], code: inCode[i] });
    return { ...practice, line: practice.start + 1, body };
  });
}
