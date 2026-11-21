import { useEffect, useState } from "react";
import {
  fetchDictionaryTermsForQuestion,
  fetchDictionaryTermExplanation,
  fetchDictionaryTermExplanationById,
} from "../../utils/api";

// Read-only against pre-generated content — never triggers AI generation.
// terms comes back empty if the admin batch job hasn't reached this
// question yet; that's expected, not an error.
//
// sourceType: "test-series" | undefined (practice/mock, the default) —
// must match whatever the caller already tracks for this question (e.g.
// the same value passed to sendChatMessage/fetchChatHistory) since a
// Test Series question can share a numeric id with an unrelated practice
// question. Omitting this for a Test Series question silently returns
// zero terms instead of erroring, which is exactly what made "AI
// keywords not showing" in Test Series look like a content gap rather
// than a wrong-endpoint bug (reported 2026-08-28).
//
// language: "en" (default) | "hi" — pass "hi" only when the question is
// actually being SHOWN in Hindi (a translation exists): Hindi terms carry
// `match`, the exact Hindi text to highlight, and the explanation comes
// back in Hindi where translated (English otherwise).
export const useAiDictionaryTerms = (questionId, sourceType, language = "en") => {
  const [terms, setTerms] = useState([]);
  const [selectedTerm, setSelectedTerm] = useState(null);
  const [explanation, setExplanation] = useState(null);
  const [loadingExplanation, setLoadingExplanation] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setTerms([]);
    if (!questionId) return undefined;

    fetchDictionaryTermsForQuestion(questionId, sourceType, language)
      .then((data) => {
        if (!cancelled) setTerms(data?.terms || []);
      })
      .catch(() => {
        if (!cancelled) setTerms([]);
      });

    return () => {
      cancelled = true;
    };
  }, [questionId, sourceType, language]);

  // `key` is what a tapped highlight carries (highlightTerms.js data-term):
  // the dictionary id for current data, or the lowercase term text for any
  // highlight built without ids.
  const openTerm = async (key) => {
    const entry = terms.find((t) => String(t.id) === String(key));
    setSelectedTerm(entry ? entry.match || entry.term : key);
    setLoadingExplanation(true);
    setExplanation(null);
    try {
      let data;
      if (entry) {
        try {
          data = await fetchDictionaryTermExplanationById(entry.id, language);
        } catch {
          // Older backend without the by-id route — English by term.
          data = await fetchDictionaryTermExplanation(entry.term);
        }
      } else {
        data = await fetchDictionaryTermExplanation(key);
      }
      setExplanation(data);
      if (data?.language && data.language !== "en" && data.englishTerm) {
        setSelectedTerm(`${data.term} (${data.englishTerm})`);
      } else if (data?.term) {
        setSelectedTerm(data.term);
      }
    } catch {
      setExplanation(null);
    } finally {
      setLoadingExplanation(false);
    }
  };

  const closeTerm = () => {
    setSelectedTerm(null);
    setExplanation(null);
  };

  return { terms, selectedTerm, explanation, loadingExplanation, openTerm, closeTerm };
};
