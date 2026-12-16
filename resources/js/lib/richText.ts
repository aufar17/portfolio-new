/**
 * A small text format for descriptions typed in the admin, so plain
 * textareas can carry structure without HTML (nothing here is ever rendered
 * as HTML, so it is safe to show as is):
 *
 *   ## Key Role           a section heading (one to three #)
 *   - Built the API       a bullet ("-", "*", "•" or "1." also work)
 *   ==Laravel 12==        a highlight, anywhere in a line
 *
 * Every other non-empty line is a paragraph. Unclosed "==" stays as typed.
 */

/** A run of text, highlighted or not. */
export type InlineSegment = { text: string; mark: boolean };
export type Inline = InlineSegment[];

export type RichBlock =
    | { type: 'heading'; text: string }
    | { type: 'text'; text: Inline }
    | { type: 'list'; items: Inline[] };

/** Blocks under one heading (`title` is null for those before the first). */
export type RichSection = { title: string | null; blocks: RichBlock[] };

const HEADING = /^#{1,3}\s+/;
const BULLET = /^(?:[-*•–]|\d+[.)])\s+/;
const MARK = /==(.+?)==/g;

/** Splits a line into plain and highlighted runs. */
export function parseInline(line: string): Inline {
    const segments: Inline = [];
    let last = 0;

    for (const match of line.matchAll(MARK)) {
        if (match.index > last) {
            segments.push({ text: line.slice(last, match.index), mark: false });
        }

        segments.push({ text: match[1], mark: true });
        last = match.index + match[0].length;
    }

    if (last < line.length) {
        segments.push({ text: line.slice(last), mark: false });
    }

    return segments;
}

export function parseRichText(source?: string | null): RichBlock[] {
    const blocks: RichBlock[] = [];

    (source ?? '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .forEach((line) => {
            const last = blocks.at(-1);

            if (HEADING.test(line)) {
                const text = line.replace(HEADING, '').replaceAll('==', '');

                if (text) {
                    blocks.push({ type: 'heading', text });
                }
            } else if (BULLET.test(line)) {
                const item = parseInline(line.replace(BULLET, ''));

                if (last?.type === 'list') {
                    last.items.push(item);
                } else {
                    blocks.push({ type: 'list', items: [item] });
                }
            } else {
                blocks.push({ type: 'text', text: parseInline(line) });
            }
        });

    return blocks;
}

/** Groups blocks under their headings; the first group has no title. */
export function splitSections(blocks: RichBlock[]): RichSection[] {
    const sections: RichSection[] = [{ title: null, blocks: [] }];

    blocks.forEach((block) => {
        if (block.type === 'heading') {
            sections.push({ title: block.text, blocks: [] });
        } else {
            sections.at(-1)!.blocks.push(block);
        }
    });

    return sections.filter(
        (section, index) => index === 0 || section.blocks.length,
    );
}

/**
 * The text before the first heading (or, when there is none, the first
 * section's) as one run of inline text, bullets marked "•", for short
 * previews that clamp it to a few lines.
 */
export function previewInline(source?: string | null): Inline {
    const first = splitSections(parseRichText(source)).find(
        (section) => section.blocks.length,
    );
    const space: InlineSegment = { text: ' ', mark: false };
    const bullet: InlineSegment = { text: '• ', mark: false };

    return (first?.blocks ?? []).flatMap((block, index) => {
        const lead = index ? [space] : [];

        if (block.type === 'text') {
            return [...lead, ...block.text];
        }

        if (block.type === 'list') {
            return block.items.flatMap((item, i) => [
                ...(index || i ? [space] : []),
                bullet,
                ...item,
            ]);
        }

        return [];
    });
}
