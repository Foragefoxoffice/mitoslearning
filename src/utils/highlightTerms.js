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
export const highlightTermsInHtml = (html, terms) => {
  if (!html || !terms?.length) return html || "";

  const sorted = [...terms].sort((a, b) => b.term.length - a.term.length);
  const pattern = new RegExp(`\\b(${sorted.map((t) => escapeRegex(t.term)).join("|")})\\b`, "gi");

  const highlightPlainText = (text) =>
    text.replace(pattern, (match) => `<span class="ai-term" data-term="${match.toLowerCase()}">${match}</span>`);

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
