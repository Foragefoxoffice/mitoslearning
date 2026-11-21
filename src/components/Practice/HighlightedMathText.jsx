import React, { useState } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { highlightTermsInHtml } from "../../utils/highlightTerms";

// Matches react-native-mathjax's own defaultOptions exactly (including
// TeX.extensions) — that library merges its defaults with whatever options
// a caller passes, so PracticeScreen's existing <MathJax> usage (options
// text) gets AMSmath.js "for free" without ever specifying it. This
// component doesn't go through that merge, so it has to include the same
// TeX.extensions explicitly, or commands like \dfrac silently break
// ("Undefined control sequence") — which is exactly what happened before
// this was added.
const MJ_OPTIONS = {
  messageStyle: "none",
  extensions: ["tex2jax.js"],
  jax: ["input/TeX", "output/HTML-CSS"],
  tex2jax: {
    inlineMath: [
      ["\\(", "\\)"],
      ["$", "$"],
    ],
    displayMath: [["$$", "$$"], ["\\[", "\\]"]],
    processEscapes: true,
  },
  TeX: {
    extensions: ["AMSmath.js", "AMSsymbols.js", "noErrors.js", "noUndefined.js"],
  },
};

const buildHtml = (contentHtml) => `
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
  <style>
    /* A WebView defaults to an opaque white surface regardless of its
       parent's background — this shows up as a visible white box wherever
       this component sits on a colored background (verified from a real
       screenshot: question/each option/hint each looked like separate
       white cards instead of blending into one panel). Both the HTML body
       AND the native WebView surface (set via its own style prop below)
       need to be transparent — CSS alone isn't enough on Android. */
    html, body { margin: 0; padding: 0; background-color: transparent; }
    .ai-term {
      color: #693f86;
      font-weight: 600;
      /* cleanHTML() wraps content in a pointer-events:none div (it disables
         link taps app-wide) — this explicitly re-enables taps for just
         these spans, overriding that ancestor. */
      pointer-events: auto;
    }
  </style>
  <script type="text/x-mathjax-config">
    MathJax.Hub.Config(${JSON.stringify(MJ_OPTIONS)});
    MathJax.Hub.Queue(function () {
      var height = document.documentElement.scrollHeight;
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: "height", value: height }));
      document.getElementById("formula").style.visibility = "";
    });
  </script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/mathjax/2.7.0/MathJax.js"></script>
  <script>
    document.addEventListener("click", function (e) {
      var el = e.target.closest(".ai-term");
      if (el) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: "term-tap", term: el.getAttribute("data-term") }));
      }
    });
  </script>
  <div id="formula" style="visibility:hidden;">${contentHtml}</div>
`;

// Purpose-built alternative to react-native-mathjax's <MathJax> for the
// spots that need tappable term highlighting (question/hint text).
// react-native-mathjax hardcodes its own onMessage handler internally for
// height-tracking, then spreads incoming props after it — passing an
// onMessage prop from outside would silently override that and break
// auto-sizing everywhere else MathJax is used in the app (answer options,
// other screens). Rather than patch that shared package (a new
// patch-package dependency + postinstall step, affecting the whole repo,
// for a two-screen feature), this is its own small WebView that
// re-implements the same height-tracking alongside term-tap detection in
// one combined, type-discriminated message channel.
const HighlightedMathText = ({ html, terms, onTermPress, style }) => {
  const [height, setHeight] = useState(1);
  const highlighted = highlightTermsInHtml(html, terms);

  const handleMessage = (event) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === "height") {
        setHeight(Number(msg.value) || 1);
      } else if (msg.type === "term-tap" && onTermPress) {
        onTermPress(msg.term);
      }
    } catch {
      // ignore malformed/unexpected messages
    }
  };

  return (
    <View style={[{ height }, style]}>
      <WebView
        scrollEnabled={false}
        originWhitelist={["*"]}
        onMessage={handleMessage}
        source={{ html: buildHtml(highlighted) }}
        style={{ backgroundColor: "transparent" }}
      />
    </View>
  );
};

export default HighlightedMathText;
