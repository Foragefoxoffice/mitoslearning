import { useEffect, useState } from "react";
import { fetchDictionaryTermsForQuestion, fetchDictionaryTermExplanation } from "../../utils/api";

// Read-only against pre-generated content — never triggers AI generation.
// terms comes back empty if the admin batch job hasn't reached this
// question yet; that's expected, not an error.
export const useAiDictionaryTerms = (questionId) => {
  const [terms, setTerms] = useState([]);
  const [selectedTerm, setSelectedTerm] = useState(null);
  const [explanation, setExplanation] = useState(null);
  const [loadingExplanation, setLoadingExplanation] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setTerms([]);
    if (!questionId) return undefined;

    fetchDictionaryTermsForQuestion(questionId)
      .then((data) => {
        if (!cancelled) setTerms(data?.terms || []);
      })
      .catch(() => {
        if (!cancelled) setTerms([]);
      });

    return () => {
      cancelled = true;
    };
  }, [questionId]);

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
