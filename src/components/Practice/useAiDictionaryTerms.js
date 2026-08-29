import { useEffect, useState } from "react";
import { fetchDictionaryTermsForQuestion, fetchDictionaryTermExplanation } from "../../utils/api";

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
export const useAiDictionaryTerms = (questionId, sourceType) => {
  const [terms, setTerms] = useState([]);
  const [selectedTerm, setSelectedTerm] = useState(null);
  const [explanation, setExplanation] = useState(null);
  const [loadingExplanation, setLoadingExplanation] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setTerms([]);
    if (!questionId) return undefined;

    fetchDictionaryTermsForQuestion(questionId, sourceType)
      .then((data) => {
        if (!cancelled) setTerms(data?.terms || []);
      })
      .catch(() => {
        if (!cancelled) setTerms([]);
      });

    return () => {
      cancelled = true;
    };
  }, [questionId, sourceType]);

  const openTerm = async (term) => {
    setSelectedTerm(term);
    setLoadingExplanation(true);
    setExplanation(null);
    try {
      const data = await fetchDictionaryTermExplanation(term);
      setExplanation(data);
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
