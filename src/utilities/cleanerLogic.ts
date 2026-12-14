export interface CleanOptions {
  stripSmartQuotes: boolean;
  normalizeDashesAndEllipsis: boolean;
  normalizeWhitespace: boolean;
  lineBreakMode: 'keep' | 'normalize-lf' | 'unwrap-paragraphs' | 'single-line';
  stripHtmlTags: boolean;
  trimLines: boolean;
}

export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  lines: number;
  paragraphs: number;
  readingTimeLabel: string;
}

export function cleanText(input: string, opts: CleanOptions): string {
  let text = input;

  if (opts.stripHtmlTags) {
    text = text.replace(/<[^>]+>/g, '');
  }

  if (opts.stripSmartQuotes) {
    text = text
      .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
      .replace(/[\u201C\u201D\u201E\u2033]/g, '"')
      .replace(/\u00A0/g, ' ');
  }

  if (opts.normalizeDashesAndEllipsis) {
    text = text
      .replace(/\u2014/g, '--')
      .replace(/[\u2012\u2013\u2212]/g, '-')
      .replace(/\u2026/g, '...');
  }

  // Always normalize CRLF to LF before line break handling
  text = text.replace(/\r\n?/g, '\n');

  if (opts.trimLines) {
    text = text
      .split('\n')
      .map((line) => line.trim())
      .join('\n');
  }

  if (opts.normalizeWhitespace) {
    text = text
      .replace(/[ \t\u200B-\u200D\uFEFF]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n');
  }

  if (opts.lineBreakMode === 'unwrap-paragraphs') {
    // Preserve blank-line paragraph breaks, unwrap hard line wraps inside paragraphs
    text = text
      .split(/\n{2,}/)
      .map((para) => para.replace(/\n+/g, ' ').replace(/\s{2,}/g, ' ').trim())
      .join('\n\n');
  } else if (opts.lineBreakMode === 'single-line') {
    text = text.replace(/\s*\n+\s*/g, ' ').trim();
  }

  return text;
}

export function computeTextStats(text: string): TextStats {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const characters = text.length;
  const charactersNoSpaces = text.replace(/\s/g, '').length;
  const lines = text.length === 0 ? 0 : text.replace(/\r\n?/g, '\n').split('\n').length;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;

  const totalSeconds = Math.round((words / 225) * 60);
  let readingTimeLabel = '0 sec';
  if (words > 0 && totalSeconds < 60) {
    readingTimeLabel = `${Math.max(1, totalSeconds)} sec`;
  } else if (totalSeconds >= 60) {
    const mins = Math.ceil(totalSeconds / 60);
    readingTimeLabel = `${mins} min`;
  }

  return {
    words,
    characters,
    charactersNoSpaces,
    lines,
    paragraphs,
    readingTimeLabel
  };
}
