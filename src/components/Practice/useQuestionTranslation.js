import { useEffect, useState } from "react";
import { fetchQuestionTranslation } from "../../utils/api";

// Per-screen toggle only for now (English default, resets each time the
// screen mounts) — the design spec's "global default in Settings" half
// is a separate, later piece; this is the first, lowest-risk slice
// (Practice screen), matching how AI Dictionary highlighting was rolled
// out incrementally too.
//
// Read-only against pre-generated content — never triggers AI generation.
// translation comes back null if the admin batch job hasn't reached this
// question yet, or hasn't started for this language at all; that's
// expected, not an error, and the caller should fall back to English.
export const useQuestionTranslation = (questionId, sourceType) => {
  const [language, setLanguage] = useState("en"); // "en" | "hi"
  const [translation, setTranslation] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setTranslation(null);

    if (language === "en" || !questionId) return undefined;

    setLoading(true);
    fetchQuestionTranslation(questionId, sourceType, language)
      .then((data) => {
        if (!cancelled) setTranslation(data?.translation || null);
      })
      .catch(() => {
        if (!cancelled) setTranslation(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [questionId, sourceType, language]);

  return { language, setLanguage, translation, loading };
};
