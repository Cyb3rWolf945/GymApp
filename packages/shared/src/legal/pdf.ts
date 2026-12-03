// A small PDF writer for the readable summary of the data export: A4 pages of text (Helvetica), headings, wrapped lines
// and page numbers. No dependencies. Characters outside Latin-1 are written as "?" (the CSV files keep everything).

export interface PdfLine {
  text: string;
  style?: 'title' | 'heading' | 'body' | 'muted';
}

const PAGE = { w: 595, h: 842, margin: 48 };
const STYLES = {
  title: { size: 20, lead: 28, bold: true, gray: 0 },
  heading: { size: 13, lead: 22, bold: true, gray: 0 },
  body: { size: 9.5, lead: 13, bold: false, gray: 0 },
  muted: { size: 9, lead: 13, bold: false, gray: 0.4 },
} as const;

const latin1 = (s: string) => s.replace(/[^\x20-\x7e\xa0-\xff]/g, (c) => (c === '\n' || c === '\t' ? ' ' : '?'));
const esc = (s: string) => latin1(s).replace(/([\\()])/g, '\\$1');

/** Wrap text to a width in points (Helvetica is about half an em per character). Very long words are cut. */
export function wrapText(text: string, size: number, width = PAGE.w - PAGE.margin * 2): string[] {
  const max = Math.max(8, Math.floor(width / (size * 0.5)));
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (let word of para.split(/\s+/).filter(Boolean)) {
      while (word.length > max) {
        if (line) {
          out.push(line);
          line = '';
        }
        out.push(word.slice(0, max));
        word = word.slice(max);
      }
      if (!line) line = word;
      else if ((line + ' ' + word).length <= max) line += ' ' + word;
      else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

/** How many pages the lines take and which lines go on each. */
export function paginate(lines: readonly PdfLine[]): { text: string; style: keyof typeof STYLES }[][] {
  const pages: { text: string; style: keyof typeof STYLES }[][] = [[]];
  let y = PAGE.margin;
  const bottom = PAGE.h - PAGE.margin - 16; // room for the page number
  for (const l of lines) {
    const style = l.style ?? 'body';
    const s = STYLES[style];
    for (const part of wrapText(l.text, s.size)) {
      if (y + s.lead > bottom && pages[pages.length - 1]!.length > 0) {
        pages.push([]);
        y = PAGE.margin;
      }
      pages[pages.length - 1]!.push({ text: part, style });
      y += s.lead;
    }
  }
  return pages;
}

export function createPdf(title: string, lines: readonly PdfLine[]): Uint8Array {
  const pages = paginate(lines);
  const objects: string[] = [];
  const add = (body: string) => objects.push(body) && objects.length; // 1-based object number
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add(''); // pages, filled in below
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids: number[] = [];
  pages.forEach((page, pageIndex) => {
    let y = PAGE.margin;
    const ops: string[] = [];
    for (const l of page) {
      const s = STYLES[l.style];
      y += s.lead;
      ops.push(`BT /${s.bold ? 'F2' : 'F1'} ${s.size} Tf ${s.gray} g ${PAGE.margin} ${(PAGE.h - y).toFixed(1)} Td (${esc(l.text)}) Tj ET`);
    }
    ops.push(`BT /F1 8 Tf 0.4 g ${PAGE.margin} ${PAGE.margin / 2} Td (${esc(`${title} - page ${pageIndex + 1} of ${pages.length}`)}) Tj ET`);
    const stream = ops.join('\n');
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${content} 0 R >>`));
  });
  objects[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  const info = add(`<< /Title (${esc(title)}) /Producer (Fuelift) >>`);

  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  // Every character is below 256 here (esc), so one byte each.
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return bytes;
}
