import { useEffect, useRef, useState } from "react";
import { fetchQuestionTranslation, fetchQuestionTranslations } from "../../utils/api";

// Per-screen toggle (English default, resets each time the screen mounts).
//
// Read-only against pre-generated content — never triggers AI generation.
// A question with no translation yet (batch job hasn't reached it) resolves
// to null, which is expected, not an error: the caller falls back to English.
//
// Pass `questionIds` (every question on the screen) and switching to Hindi
// loads ALL of them in one request up front, so moving between questions
// shows Hindi instantly instead of flashing English while each one loads.
// Without it (or for a question outside the list) it fetches one at a time.
const BATCH_SIZE = 300; // backend max per request
const FALLBACK_CONCURRENCY = 6;

export const useQuestionTranslation = (questionId, sourceType, questionIds = null) => {
  const [language, setLanguage] = useState("en"); // "en" | "hi"
  // questionId -> translation row, or null once known to have none
  const [translations, setTranslations] = useState({});
  const requestedRef = useRef(new Set()); // ids already fetched or in flight
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const store = (entries) => {
    if (mountedRef.current) setTranslations((prev) => ({ ...prev, ...entries }));
  };

  const fetchOneByOne = async (ids) => {
    let next = 0;
    const worker = async () => {
      while (next < ids.length) {
        const id = ids[next++];
        try {
          const data = await fetchQuestionTranslation(id, sourceType, language);
          store({ [id]: data?.translation || null });
        } catch {
          store({ [id]: null });
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(FALLBACK_CONCURRENCY, ids.length) }, worker));
  };

  const load = async (ids) => {
    const todo = ids.filter((id) => id && !requestedRef.current.has(id));
    if (!todo.length) return;
    todo.forEach((id) => requestedRef.current.add(id));

    for (let i = 0; i < todo.length; i += BATCH_SIZE) {
      const chunk = todo.slice(i, i + BATCH_SIZE);
      try {
        const found = await fetchQuestionTranslations(chunk, sourceType, language);
        store(Object.fromEntries(chunk.map((id) => [id, found[id] || null])));
      } catch {
        // Server without the batch endpoint yet (or a network blip):
        // still load everything, just in parallel single requests.
        await fetchOneByOne(chunk);
      }
    }
  };

  const idsKey = Array.isArray(questionIds) ? questionIds.join(",") : "";

  // Whole screen at once when the student switches to Hindi.
  useEffect(() => {
    if (language === "en" || !idsKey) return;
    // Current question first, so it is never stuck behind a big batch.
    const ids = idsKey.split(",").map(Number);
    load(questionId ? [questionId, ...ids.filter((id) => id !== questionId)] : ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load is stable in behaviour; keyed on ids/language
  }, [language, idsKey, sourceType]);

  // A question not in the list (or no list given) — fetch it on its own.
  useEffect(() => {
    if (language === "en" || !questionId) return;
    load([questionId]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, questionId, sourceType]);

  const resolved = questionId != null && Object.prototype.hasOwnProperty.call(translations, questionId);
  return {
    language,
    setLanguage,
    translation: language === "hi" && resolved ? translations[questionId] : null,
    loading: language === "hi" && !!questionId && !resolved,
  };
};
