// Wraps AI-generated text for safe rendering inside the MathJax WebView —
// mirrors PracticeScreen.jsx's local cleanHTML (not extracted from there,
// to avoid touching that already-working screen for this feature; some
// duplication is an accepted tradeoff for not risking a regression there).
// pointer-events:none on the wrapper is fine here since chat messages
// never contain tappable spans (unlike question/hint text, which
// HighlightedMathText's .ai-term class explicitly re-enables pointer-events
// for).
export const cleanHtml = (text = "", color = "#000000") => {
  if (!text) return "<div></div>";

  const cleaned = text
    // Collapse any redundant <br> runs already in the raw text FIRST, so
    // this doesn't later eat the intentional paragraph-gap <br><br> added
    // below from plain-text \n\n.
    .replace(/(<br\s*\/?>\s*){2,}/gi, "<br>")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    // Chat replies arrive as plain text (no HTML), so a blank line between
    // paragraphs is just "\n\n" — which HTML would otherwise collapse to
    // nothing, rendering the whole reply as one unbroken block.
    .replace(/\n\n/g, "<br><br>")
    .replace(/\n/g, "<br>");

  return `
    <div style="padding:0;margin:0;line-height:1.5;pointer-events:none;color:${color};">
      ${cleaned.trim()}
    </div>
  `;
};
