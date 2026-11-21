const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Matches a full LaTeX math span — $$...$$, $...$, \(...\), or \[...\] —
// as one unit. Order matters: $$ must be tried before the single-$
// alternative, or the pair would each get consumed as two empty $...$
// matches instead of one $$...$$ span.
const MATH_SPAN_PATTERN = /(\$\$[\s\S]*?\$\$|\$[^$\n]*?\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/g;

// Wraps matched terms in <span class="ai-term" data-term="..."> — but ONLY
// inside plain text, never inside an HTML tag/attribute (splits on tags
// first and leaves any "<...>" segment completely untouched) and never
// inside a LaTeX math span (further split on math delimiters within each
// text segment) — real bug hit in production: "stress" is both a
// dictionary term AND appears inside \text{Stress} in dimensional-formula
// hints, so wrapping it there injected an HTML tag into the middle of the
// TeX source and MathJax silently failed to render the whole expression,
// leaving raw LaTeX visible on screen.
// Word characters for keyword boundaries: ASCII \w PLUS Devanagari letters
// and marks (not the danda U+0964/5). JS's \b only knows [A-Za-z0-9_], so
// with Hindi text it sees a "boundary" between every letter — a Hindi
// keyword would match inside longer words, or a term ending in a vowel sign
// would never match. A leading group plus a lookahead is used instead of
// lookbehind for broad Hermes/JSC regex support.
const WORD_CHARS = "\\w\\u0900-\\u0963\\u0966-\\u097F";

// terms: [{ id, term, match? }]. `match` (Hindi mode) is the exact text the
// translated question uses for the keyword; otherwise `term` is matched.
// data-term carries the dictionary id when present, so a tap opens that
// exact entry (by-term lookup could pick another subject's entry for words
// like "pressure"); terms without an id keep the old lowercase-text value.
export const highlightTermsInHtml = (html, terms) => {
  if (!html || !terms?.length) return html || "";

  const keyFor = new Map();
  for (const t of terms) {
    const text = (t.match || t.term || "").trim();
    if (text && !keyFor.has(text.toLowerCase())) {
      keyFor.set(text.toLowerCase(), t.id != null ? String(t.id) : text.toLowerCase());
    }
  }
  if (keyFor.size === 0) return html;

  const sorted = [...keyFor.keys()].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`(^|[^${WORD_CHARS}])(${sorted.map(escapeRegex).join("|")})(?![${WORD_CHARS}])`, "gi");

  const highlightPlainText = (text) =>
    text.replace(
      pattern,
      (whole, before, match) =>
        `${before}<span class="ai-term" data-term="${keyFor.get(match.toLowerCase())}">${match}</span>`
    );

  const tagParts = html.split(/(<[^>]+>)/g);

  return tagParts
    .map((part) => {
      if (part.startsWith("<")) return part;

      // String.split with a capturing group alternates
      // [text, match, text, match, ...] — odd indices are the math spans
      // themselves, left untouched; even indices are safe to highlight.
      return part
        .split(MATH_SPAN_PATTERN)
        .map((segment, i) => (i % 2 === 1 ? segment : highlightPlainText(segment)))
        .join("");
    })
    .join("");
};
