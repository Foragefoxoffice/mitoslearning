// utils/api.js
import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Buffer } from "buffer";
import { Platform } from "react-native";
import DeviceInfo from "react-native-device-info";
import { navigationRef } from "../navigation/RootNavigation";
import { API_BASE_URL } from "../config";
import { getCache, setCache, isCacheValid, CACHE_CONFIG } from "./cache";
export { isCacheValid };

/** =======================
 *  POLYFILLS
 *  ======================= */
if (typeof global.atob !== "function") {
  global.atob = (data) => Buffer.from(data, "base64").toString("binary");
}
if (typeof global.btoa !== "function") {
  global.btoa = (data) => Buffer.from(data, "binary").toString("base64");
}

/** =======================
 *  AXIOS INSTANCE + CONFIG
 *  ======================= */
const API = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000, // 15s — prevents ANR from hanging requests
});
const REFRESH_URL = "/auth/refresh-token";
const MAX_NETWORK_RETRIES = 2;
const NETWORK_RETRY_DELAY_MS = 1000;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** =======================
 *  ASYNC STORAGE HELPERS
 *  ======================= */
const storage = {
  get: async (key) => {
    try {
      return await AsyncStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: async (key, value) => {
    try {
      if (value !== undefined && value !== null && value !== "")
        await AsyncStorage.setItem(key, String(value));
      else await AsyncStorage.removeItem(key);
    } catch { }
  },
};

/** =======================
 *  DEVICE IDENTITY
 *  A stable per-install UUID + a lightweight platform label, both sent
 *  with every login/OTP-verify call so the backend can tell "this is the
 *  same device logging back in" from "a different device is trying to
 *  log in" (single-device login — see docs/superpowers/specs/
 *  2026-09-02-single-device-login-design.md).
 *  ======================= */
function generateUuidV4() {
  // Non-cryptographic — this is a device LABEL for a UI message, not a
  // security-relevant secret. The actual security-relevant sessionId is
  // minted server-side (see backend/src/utils/session.js).
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

let cachedDeviceId = null;

export async function getDeviceId() {
  if (cachedDeviceId) return cachedDeviceId;

  const existing = await storage.get("deviceId");
  if (existing) {
    cachedDeviceId = existing;
    return existing;
  }

  const fresh = generateUuidV4();
  await storage.set("deviceId", fresh);
  cachedDeviceId = fresh;
  return fresh;
}

export function getDeviceLabel() {
  // Real brand/model (e.g. "samsung SM-S911B", "Apple iPhone15,2") so the
  // "Already Logged In" modal shows something a user recognizes as their
  // own phone, not "Android 34" (Platform.Version is just the SDK level,
  // not the phone). Falls back to the old OS+version string if the native
  // module isn't actually linked in a given build — this dependency was
  // declared but unused before this feature, so its linking wasn't
  // verified ahead of time.
  try {
    const brand = DeviceInfo.getBrand();
    const model = DeviceInfo.getModel();
    if (brand && model) return `${brand} ${model}`;
  } catch (e) {
    // fall through to the OS+version fallback below
  }
  return `${Platform.OS === "ios" ? "iOS" : "Android"} ${Platform.Version}`;
}

/** =======================
 *  PERSISTENT CACHE WITH ASYNCSTORAGE
 *  ======================= */
const fetchWithCache = async (key, fetcher, ttl = CACHE_CONFIG.DEFAULT) => {
  // Try to get from cache first
  const cached = await getCache(key);
  if (cached !== null) {
    return cached;
  }

  // Cache miss - fetch from API
  const data = await fetcher();

  // Store in cache for next time
  await setCache(key, data, ttl);

  return data;
};

/** =======================
 *  AUTH HEADER MANAGEMENT
 *  ======================= */
function setAuthHeader(token) {
  if (token) API.defaults.headers.common.Authorization = `Bearer ${token}`;
  else delete API.defaults.headers.common.Authorization;
}

/** =======================
 *  JWT HELPERS
 *  ======================= */
function parseJwt(token) {
  try {
    const base64 =
      token.split(".")[1]?.replace(/-/g, "+").replace(/_/g, "/") || "";
    return JSON.parse(decodeURIComponent(escape(atob(base64))));
  } catch {
    return null;
  }
}

function isExpired(token) {
  const p = parseJwt(token);
  if (!p?.exp) return true;
  return Date.now() >= p.exp * 1000;
}

/** =======================
 *  PROACTIVE REFRESH TIMER
 *  ======================= */
let refreshTimer = null;

function clearRefreshTimer() {
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
}

function scheduleProactiveRefresh(accessToken) {
  clearRefreshTimer();
  const payload = parseJwt(accessToken);
  if (!payload?.exp) return;
  const delay = Math.max(payload.exp * 1000 - Date.now() - 60_000, 1000);
  refreshTimer = setTimeout(() => {
    refreshAccessToken().catch(() => logout());
  }, delay);
}

/** =======================
 *  AUTH STATE TEARDOWN
 *  Stops the proactive-refresh timer and removes the bearer token from
 *  the shared Axios instance's default headers. Does NOT touch
 *  AsyncStorage or navigation — callers (e.g. account deletion) that need
 *  storage cleared are responsible for that themselves.
 *  ======================= */
export function clearAuthState() {
  clearRefreshTimer();
  setAuthHeader(null);
}

/** =======================
 *  TOKEN MANAGEMENT
 *  ======================= */
export async function setTokens(accessToken, refreshToken, extra = {}) {
  await storage.set("token", accessToken || "");
  await storage.set("refreshToken", refreshToken || "");
  if (extra.userId !== undefined) await storage.set("userId", String(extra.userId));
  if (extra.role !== undefined) await storage.set("role", String(extra.role));

  setAuthHeader(accessToken);
  if (accessToken) scheduleProactiveRefresh(accessToken);
}

export async function logout() {
  // Clear FCM token from backend before clearing auth
  try {
    await API.post("/users/clear-fcm-token");
  } catch (e) {
    // Ignore - token/network may already be invalid
  }

  clearRefreshTimer();
  await storage.set("token", "");
  await storage.set("refreshToken", "");
  await storage.set("userId", "");
  await storage.set("role", "");
  setAuthHeader(null);

  if (navigationRef?.isReady?.()) {
    navigationRef.navigate("Login");
  }
}

/** =======================
 *  REFRESH HANDLING
 *  ======================= */
let refreshing = null;

let onSessionRevoked = () => {};
export function setOnSessionRevoked(callback) {
  onSessionRevoked = callback || (() => {});
}

export async function callRefresh() {
  const rt = await storage.get("refreshToken");
  if (!rt) throw new Error("No refresh token");

  try {
    const res = await axios.post(`${API.defaults.baseURL}${REFRESH_URL}`, {
      refreshToken: rt,
    });
    const newAT = res?.data?.accessToken;
    const newRT = res?.data?.refreshToken || rt;
    if (!newAT) throw new Error("Refresh failed: no accessToken in response");

    await setTokens(newAT, newRT);
    return newAT;
  } catch (error) {
    if (error?.response?.data?.code === "SESSION_REVOKED") {
      onSessionRevoked(error.response.data.message);
    }
    throw error;
  }
}

function refreshAccessToken() {
  if (!refreshing) {
    refreshing = callRefresh()
      .catch((e) => {
        logout();
        throw e;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

/** =======================
 *  INTERCEPTORS
 *  ======================= */
API.interceptors.request.use(
  async (config) => {
    const t = await storage.get("token");
    if (t) config.headers.Authorization = `Bearer ${t}`;
    return config;
  },
  (error) => {
    // Handle request errors (e.g. network irrelevant)
    return Promise.reject(error);
  }
);

API.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;

    // ✅ Handle Network Errors (No response received = truly offline)
    if (!response) {
      if (error.code === "ERR_NETWORK" || error.code === "ECONNABORTED") {
        // Most "Network Error"s are brief connectivity blips (a dropped
        // packet, a momentary WiFi hiccup, a backend restart), not a real
        // outage. Retry the same request a couple of times with backoff
        // before treating it as a genuine failure — this avoids bouncing
        // the whole app to NoApiScreen for something that would have
        // succeeded a second later.
        config.__networkRetryCount = config.__networkRetryCount || 0;
        if (config && config.__networkRetryCount < MAX_NETWORK_RETRIES) {
          config.__networkRetryCount += 1;
          await wait(NETWORK_RETRY_DELAY_MS * config.__networkRetryCount);
          return API(config);
        }
        // A slow LLM reply (e.g. sendChatMessage) hitting its own longer
        // timeout is NOT the same signal as "this student is offline" — an
        // ECONNABORTED here is expected occasionally under normal
        // connectivity, so it shouldn't yank the whole app to the full-screen
        // NoApiScreen. Those requests opt out via `skipOfflineRedirect` and
        // let the calling screen show its own inline error instead.
        if (!config?.skipOfflineRedirect && navigationRef.isReady()) {
          // Reset (not navigate/push) so the screen that failed to load isn't
          // left underneath — otherwise its own "leave page?" guard (e.g.
          // TestScreen's beforeRemove) fires when going back from NoApiScreen,
          // even though nothing was actually in progress to lose.
          navigationRef.reset({ index: 0, routes: [{ name: "NoApi" }] });
        }
      }
      return Promise.reject(error);
    }

    if (config.__isRetry) return Promise.reject(error);

    // Deleted account's phone/email (403 ACCOUNT_DELETED from login/OTP
    // endpoints) isn't an expired session — pass it straight to the screen
    // so the student sees the real message, not a refresh error.
    if (response.data?.code === "ACCOUNT_DELETED") return Promise.reject(error);

    // 500 server errors: let individual screens handle them inline, don't hijack navigation

    if (response.status === 401 || response.status === 403) {
      try {
        const newToken = await refreshAccessToken();
        config.__isRetry = true;
        config.headers.Authorization = `Bearer ${newToken}`;
        return API(config);
      } catch (e) {
        return Promise.reject(e);
      }
    }
    return Promise.reject(error);
  }
);

/** =======================
 *  ON APP LOAD
 *  ======================= */
export async function ensureAuthOnLoad() {
  const at = await storage.get("token");
  const rt = await storage.get("refreshToken");

  if (at) setAuthHeader(at);

  if (!at && rt) {
    try {
      await refreshAccessToken();
    } catch { }
    return;
  }

  if (at && isExpired(at)) {
    if (rt) {
      try {
        await refreshAccessToken();
      } catch { }
    } else {
      logout();
    }
  } else if (at) {
    scheduleProactiveRefresh(at);
  }
}

/* ======================================================
   ✅ PHONE NORMALIZER (null-safe)
====================================================== */
function normalizePhone(phoneNumber) {
  if (!phoneNumber) return "";
  phoneNumber = String(phoneNumber).replace(/\s+/g, "");
  if (!phoneNumber.startsWith("+")) phoneNumber = "+91" + phoneNumber;
  return phoneNumber;
}

/* ======================================================
   ✅ WHATSAPP OTP (phoneNumber + login/register)
====================================================== */
export const sendWhatsappOtp = async (phoneNumber) => {
  phoneNumber = normalizePhone(phoneNumber);
  const { data } = await API.post("/auth/whatsapp/send-otp", { phoneNumber });
  return data;
};

export const verifyWhatsappOtp = async (phoneNumber, otp, registrationFields = null, opts = {}) => {
  phoneNumber = normalizePhone(phoneNumber);

  const payload = {
    phoneNumber,
    otp,
    ...(registrationFields || {}), // { name, email, className } for new users
    deviceId: await getDeviceId(),
    deviceLabel: getDeviceLabel(),
    force: !!opts.force,
  };

  const { data } = await API.post("/auth/whatsapp/verify-otp", payload);

  if (data?.requiresRegistration) return data;

  await setTokens(data.accessToken, data.refreshToken, {
    userId: data?.user?.id,
    role: data?.role,
  });

  return data;
};

/* ======================================================
   ✅ EMAIL OTP (email + login/register)
====================================================== */
export const sendEmailOtp = async (email) => {
  const { data } = await API.post("/auth/email/send-otp", { email });
  return data;
};

export const verifyEmailOtp = async (email, otp, registrationFields = null, opts = {}) => {
  const payload = {
    email,
    otp,
    ...(registrationFields || {}), // { name, phoneNumber, className }
    deviceId: await getDeviceId(),
    deviceLabel: getDeviceLabel(),
    force: !!opts.force,
  };

  const { data } = await API.post("/auth/email/verify-otp", payload);

  if (data?.requiresRegistration) return data;

  await setTokens(data.accessToken, data.refreshToken, {
    userId: data?.user?.id,
    role: data?.role,
  });

  return data;
};


export const isLoggedIn = async () => !!(await storage.get("token"));

/** =======================
 *  API CALLS
 *  ======================= */
// Subjects / Portions
export const fetchSubjects = () =>
  fetchWithCache("subjects", async () => (await API.get("/subjects")).data, CACHE_CONFIG.SUBJECTS);

export const fetchPortions = () =>
  fetchWithCache("portions", async () => (await API.get("/portions")).data, CACHE_CONFIG.PORTIONS);
export const fetchSubjectsByPortions = (portionId) =>
  fetchWithCache(`subjects_portion_${portionId}`, async () => (await API.get(`/subjects/subject/${portionId}`)).data, CACHE_CONFIG.SUBJECTS);

// Chapters / Topics
export const fetchChaptersBySubject = (subjectId) =>
  fetchWithCache(`chapters_${subjectId}`, async () => (await API.get(`/chapters/chapter/${subjectId}`)).data, CACHE_CONFIG.CHAPTERS);
export const fetchChaptersBySubjectWithCounts = (subjectId) =>
  fetchWithCache(`chapters_counts_${subjectId}`, async () => (await API.get(`/chapters/chapters-with-counts/${subjectId}`)).data, CACHE_CONFIG.CHAPTERS);
export const fetchChapter = (chapterId) =>
  fetchWithCache(`chapter_${chapterId}`, async () => (await API.get(`/chapters/chapter/${chapterId}`)).data, CACHE_CONFIG.CHAPTERS);
export const fetchChapterTopics = (chapterId) =>
  fetchWithCache(`chapter_topics_${chapterId}`, async () => (await API.get(`/topics/chapter/${chapterId}`)).data, CACHE_CONFIG.TOPICS);
export const fetchTopicsWithPDF = (chapterId) =>
  fetchWithCache(`topics_with_pdf_${chapterId}`, async () => (await API.get(`/pdf/chapters/${chapterId}/topics-with-topic-pdfs`)).data, CACHE_CONFIG.TOPICS);
export const fetchTopics = (chapterId) =>
  fetchWithCache(`topics_${chapterId}`, async () => (await API.get(`/topics/topic/${chapterId}`)).data, CACHE_CONFIG.TOPICS);
export const fetchTopicsByChapterWithCounts = (chapterId) =>
  fetchWithCache(`topics_counts_${chapterId}`, async () => (await API.get(`/topics/by-chapter-with-counts/${chapterId}`)).data, CACHE_CONFIG.TOPICS);
export const fetchQuestionType = () =>
  fetchWithCache("question_types", async () => (await API.get("/question-types")).data, CACHE_CONFIG.QUESTION_TYPES);
export const fetchQuestionTypesByChapterWithCounts = (chapterId) =>
  fetchWithCache(`question_types_chapter_${chapterId}`, async () => (await API.get(`/question-types/by-chapter/${chapterId}`)).data, CACHE_CONFIG.QUESTION_TYPES);

// Questions - DO NOT CACHE (too large, 20,000+ items would overflow storage)
export const fetchQuestionBychapter = (chapterId) =>
  API.get(`/questions/chapter/${chapterId}`);
export const fetchQuestionByTopic = (topicId) =>
  API.get(`/questions/topic/${topicId}`);
export const fetchQuestionByType = (typeId) =>
  API.get(`/questions/topic/${typeId}`);
export const fetchQuestion = (topicId) =>
  API.get(`/questions?topicId=${topicId}`);

export const fetchQuestionsByIds = async (ids) => {
  const { data } = await API.post('/questions/by-ids', { ids });
  return data;
};

export const fetchQuestions = (topics) => {
  const topicIds = topics.join(",");
  return API.get(`/questions/topics?topicIds=${topicIds}`);
};

export const fetchQuestionsByTypes = (selectedQuestionTypes, chapterId) => {
  const questionTypeIds = selectedQuestionTypes.join(",");
  return API.get(
    `/questions/questiontype?questionTypeIds=${questionTypeIds}&chapterId=${chapterId}`
  );
};

export const getQuestionsBySubjectAndQuestionId = (
  subjectId,
  selectedQuestionTypes
) =>
  API.get(
    `/questions/by-subject-and-id?subjectId=${subjectId}&questiontypeId=${selectedQuestionTypes}`
  );

export const getQuestionsBySubjectAndChapterId = (subjectId, chapterId) =>
  API.get(
    `/questions/by-subject-and-chapter-id?subjectId=${subjectId}&chapterId=${chapterId}`
  );

// Full test - DO NOT CACHE (too large, would overflow storage)
export const fetchFullTestQuestion = () =>
  API.get(`/questions/fulltest`);
export const fetchFullTestByPortion = (portionId) =>
  API.get(`/questions/portion/${portionId}`);
export const fetchFullTestBySubject = (portionId, subjectId) =>
  API.get(`/questions/portion/${portionId}/subject/${subjectId}`);
export const fetchFullTestByChapter = (portionId, subjectId, chapterId) =>
  API.get(
    `/questions/portion/${portionId}/subject/${subjectId}/chapter/${chapterId}`
  );

// Custom test
export const fetchCustomTestQuestions = async (
  portionId,
  chapterIds,
  questionLimit
) => {
  const { data } = await API.post("/questions/custom", {
    portionId,
    chapterIds,
    questionLimit,
  });
  return data;
};

// Results / Leaderboard
export const fetchResultByUser = (userId) => API.get(`/tests/${userId}`);
export const fetchLeaderBoard = async (userId) =>
  (await API.get(`/tests/leaders${userId ? `?userId=${userId}` : ''}`)).data;

export const getUserTests = async () => {
  try {
    const userId = await storage.get('userId');
    if (!userId) return [];
    const { data } = await API.get(`/tests/${userId}`);
    const list = Array.isArray(data) ? data : (data?.tests || data?.data || []);
    return list;
  } catch (err) {
    console.error('Error fetching user tests from DB:', err.response?.data || err.message);
    return [];
  }
};

// Favorites
export const checkFavoriteStatus = async (userId) =>
  (await API.get(`/fav-questions/${userId}`)).data;
export const addFavoriteQuestion = async (userId, questionId) =>
  (
    await API.post("/fav-questions", {
      userId: parseInt(userId, 10),
      questionId,
    })
  ).data;
export const removeFavoriteQuestion = async (userId, questionId) =>
  (
    await API.delete("/fav-questions", {
      data: { userId: parseInt(userId, 10), questionId },
    })
  ).data;

// TS Question Favorites
export const checkTsFavoriteStatus = async (userId) =>
  (await API.get(`/fav-ts-questions/${userId}`)).data;
export const addFavoriteTsQuestion = async (userId, questionId) =>
  (
    await API.post("/fav-ts-questions", {
      userId: parseInt(userId, 10),
      questionId: parseInt(questionId, 10),
    })
  ).data;
export const removeFavoriteTsQuestion = async (userId, questionId) =>
  (
    await API.delete("/fav-ts-questions", {
      data: { userId: parseInt(userId, 10), questionId: parseInt(questionId, 10) },
    })
  ).data;

/** =======================
 *  AI DICTIONARY (read-only, pre-generated content)
 *  Never triggers AI generation — if a term isn't in the dictionary yet
 *  (admin's batch job hasn't reached it), it's just not returned.
 *  ======================= */
// sourceType must match whatever the question actually came from — a
// Test Series question can share the same numeric id as a practice
// question (independent id sequences, see backend's ai_dictionary_mapping
// scoping), so hitting the wrong endpoint silently returns zero terms
// instead of the real ones. Was unconditionally hitting the practice-only
// endpoint regardless of source until 2026-08-28, which is exactly why
// Test Series questions never showed any AI keywords at all.
// lang "hi" (2026-10-13): each term also carries `match` — the exact text
// the HINDI question uses for it — and keywords absent from the Hindi text
// are left out. English keeps its original cache key and response shape.
export const fetchDictionaryTermsForQuestion = (questionId, sourceType, lang = "en") => {
  const isTestSeries = sourceType === "test-series";
  const isEnglish = !lang || lang === "en";
  return fetchWithCache(
    `dictionary_terms_q_${isTestSeries ? "ts" : "mock"}_${questionId}${isEnglish ? "" : `_${lang}`}`,
    async () =>
      (
        await API.get(
          isTestSeries
            ? `/ai/test-series-dictionary/for-question/${questionId}`
            : `/ai/dictionary/for-question/${questionId}`,
          isEnglish ? undefined : { params: { lang } }
        )
      ).data,
    CACHE_CONFIG.DICTIONARY_TERMS
  );
};

export const fetchDictionaryTermExplanation = (term) =>
  fetchWithCache(
    `dictionary_term_${term.toLowerCase()}`,
    async () => (await API.get(`/ai/dictionary/term/${encodeURIComponent(term)}`)).data,
    CACHE_CONFIG.DICTIONARY_EXPLANATION
  );

// Exact entry by dictionary id (what a keyword tap carries since
// 2026-10-13), in `lang` when a translation exists — the response's
// `language` says which one actually came back, and `englishTerm` is the
// original keyword.
export const fetchDictionaryTermExplanationById = (id, lang = "en") =>
  fetchWithCache(
    `dictionary_term_id_${id}_${lang || "en"}`,
    async () => (await API.get(`/ai/dictionary/term-id/${id}`, lang && lang !== "en" ? { params: { lang } } : undefined)).data,
    CACHE_CONFIG.DICTIONARY_EXPLANATION
  );

/** =======================
 *  REGIONAL LANGUAGE TRANSLATION (read-only, pre-generated)
 *  Same "never triggers AI generation" contract as AI Dictionary above —
 *  if a question hasn't been translated yet, the API returns
 *  { translation: null } rather than erroring, and the caller falls back
 *  to the English content it already has.
 *  ======================= */
export const fetchQuestionTranslation = (questionId, sourceType, lang = "hi") => {
  const isTestSeries = sourceType === "test-series";
  return fetchWithCache(
    `translation_${lang}_${isTestSeries ? "ts" : "mock"}_${questionId}`,
    async () =>
      (
        await API.get(`/ai/translation/for-question/${questionId}`, {
          params: { lang, source: isTestSeries ? "test_series" : "practice" },
        })
      ).data,
    CACHE_CONFIG.QUESTION_TRANSLATION
  );
};

// Batch: a whole test's translations in one call (max 300 ids/request),
// -> { [questionId]: translation }. Not cached here — useQuestionTranslation
// keeps the result for the screen's lifetime.
export const fetchQuestionTranslations = async (questionIds, sourceType, lang = "hi") => {
  const { data } = await API.get(`/ai/translation/for-questions`, {
    params: {
      ids: questionIds.join(","),
      lang,
      source: sourceType === "test-series" ? "test_series" : "practice",
    },
  });
  return data?.translations || {};
};

// AI Chat — live, per-question conversation. No client-side caching (unlike
// Dictionary's static content, chat is inherently live).
//
// Generating a reply (especially a "complex" one routed to a stronger
// model — see ai-service/chatService.js classifyComplexity) can easily take
// longer than the app's default 15s API timeout, which was tuned for plain
// CRUD calls. Without these overrides, a student asking a normal question
// would see the whole app get bounced to the full-screen "No Connection"
// error just because the AI was still thinking — not because they're
// actually offline. skipOfflineRedirect leaves that case to AiChatScreen's
// own inline error handling instead.
export const sendChatMessage = (questionId, message, hasAnswered, sourceType) =>
  API.post(
    "/ai/chat/message",
    { questionId, message, hasAnswered, sourceType },
    { timeout: 60000, skipOfflineRedirect: true }
  ).then((res) => res.data);

// No questionId (Home screen "general" chat, no question in view) shares
// one persistent session per user under sentinel id 0 — mirrors
// ai-service's chatService.js GENERAL_CHAT_QUESTION_ID. sourceType must
// match whatever sendChatMessage was called with for this question — same
// questionId can be a different question depending on source (see
// sendChatMessage below), so history has to be looked up the same way.
export const fetchChatHistory = (questionId, sourceType) =>
  API.get(`/ai/chat/history/${questionId || 0}`, { params: { sourceType } }).then((res) => res.data);

// { used, limit, remaining, resets: "daily" | "never" } — 403s for
// non-premium/non-trial users, same gate as the rest of AI Chat.
export const fetchChatQuota = () => API.get("/ai/chat/quota").then((res) => res.data);

// Wrong-question reports
export const reportWrongQuestion = async (questionId, reason, sourceType = "mock") =>
  (await API.post("/wrong-reports", { questionId, reason, sourceType })).data;
export const getAllWrongQuestionReports = async () =>
  (await API.get("/wrong-reports")).data;
export const updateWrongQuestionReportStatus = async (id, status) =>
  (await API.patch(`/wrong-reports/${id}`, { status })).data;

/** =======================
 *  TEST RESULT SUBMISSION
 *  ======================= */
export const submitTestResult = async (resultData) => {
  try {
    const userId = await storage.get("userId");
    if (!userId) {
      throw new Error("User ID not found in storage. Please log in again.");
    }

    const payload = {
      ...resultData,
      userId: parseInt(userId, 10),
    };

    const { data } = await API.post("/tests", payload);
    return data;
  } catch (err) {
    console.error(
      "❌ Error submitting test result:",
      err.response?.data || err.message
    );
    throw err;
  }
};

/** =======================
 *  PDF MATERIALS
 *  ======================= */
export const fetchTopicPdfs = async (topicId) => {
  const { data } = await API.get(`/pdf/topic/${topicId}`);
  return data;
};

/** =======================
 *  TOPIC EXPLANATION VIDEOS (YouTube, one per topic)
 *  Not cached — admins add/replace videos and they should show up immediately.
 *  ======================= */
export const fetchChapterTopicVideos = async (chapterId) => {
  const { data } = await API.get(`/topic-videos/chapter/${chapterId}`);
  return Array.isArray(data) ? data : [];
};

/** Practice topic completion (✅ per user + all-users "N students completed") */
export const completeTopicPractice = async (payload) => {
  const { data } = await API.post('/topic-progress/complete', payload);
  return data; // { completedTopicIds }
};

export const fetchChapterTopicProgress = async (chapterId) => {
  const { data } = await API.get(`/topic-progress/chapter/${chapterId}`);
  return { completedTopicIds: data?.completedTopicIds || [], counts: data?.counts || {} };
};

// { [chapterId]: students who completed a topic in that chapter }
export const fetchSubjectChapterCounts = async (subjectId) => {
  const { data } = await API.get(`/topic-progress/subject/${subjectId}`);
  return data?.counts || {};
};

/** =======================
 *  FREE MATERIALS
 *  ======================= */

// Get all free materials by subject
// Get all free materials by subject
export const fetchFreeMaterialsBySubject = async (subjectId) => {
  try {
    const { data } = await API.get(`/freematerials/subject/${subjectId}`);
    return data;
  } catch (error) {
    console.error("Error fetching free materials by subject:", error);
    throw error;
  }
};

// Get all free materials by chapter
export const fetchFreeMaterialsByChapter = async (chapterId) => {
  try {
    const { data } = await API.get(`/freematerials/chapter/${chapterId}`);
    return data;
  } catch (error) {
    console.error("Error fetching free materials by chapter:", error);
    throw error;
  }
};

/** =======================
 *  NOTIFICATION APIs
 *  ======================= */

// Save FCM token from app
export const saveFcmToken = async (fcmToken) => {
  try {
    // platform lets admin target Android-only / iOS-only pushes.
    const { data } = await API.post("/users/save-fcm-token", { fcmToken, platform: Platform.OS });
    return data;
  } catch (error) {
    console.error("Error saving FCM token:", error);
    throw error;
  }
};

// Clear FCM token on logout
export const clearFcmToken = async () => {
  try {
    const { data } = await API.post("/users/clear-fcm-token");
    return data;
  } catch (error) {
    console.error("Error clearing FCM token:", error);
  }
};

// Get my notifications (for user notification page)
export const fetchMyNotifications = async () => {
  try {
    const { data } = await API.get("/notifications/my");
    return data;
  } catch (error) {
    console.error("Error fetching my notifications:", error);
    throw error;
  }
};

// Admin: send notification (template)
export const sendAdminNotification = async ({
  title,
  message,
  sendToAll,
  userId,
}) => {
  try {
    const { data } = await API.post("/notifications/send", {
      title,
      message,
      sendToAll,
      userId,
    });
    return data;
  } catch (error) {
    console.error("Error sending notification:", error);
    throw error;
  }
};

// ✅ MARK ONE NOTIFICATION AS READ
export const markNotificationRead = async (notificationId) => {
  try {
    const { data } = await API.patch(`/notifications/${notificationId}/read`);
    return data;
  } catch (error) {
    console.error("Error marking notification as read:", error);
    throw error;
  }
};

// ✅ MARK ALL NOTIFICATIONS AS READ
export const markAllNotificationsRead = async () => {
  try {
    const { data } = await API.patch("/notifications/read-all");
    return data;
  } catch (error) {
    console.error("Error marking all notifications as read:", error);
    throw error;
  }
};


// ⭐ Google Play: verify one-time purchase
export const verifyGoogleOneTimePurchase = async ({
  purchaseToken,
  productId,
  packageName,
}) => {
  try {
    const { data } = await API.post("/subscription/google/verify", {
      purchaseToken,
      productId,
      packageName,
    });
    return data;
  } catch (error) {
    console.error("Error verifying Google purchase:", error);
    throw error;
  }
};

// ⭐ Apple: verify subscription purchase
export const verifyAppleSubscription = async ({
  receiptData,
  productId,
  transactionId,
}) => {
  try {
    const { data } = await API.post("/subscription/apple/verify", {
      receiptData,
      productId,
      transactionId,
    });
    return data;
  } catch (error) {
    console.error("Error verifying Apple subscription:", error);
    throw error;
  }
};

// ==========================================
// 🌟 SUBSCRIPTION & PAYMENT APIs
// ==========================================

// ⭐ Start 10-day free trial
export const startFreeTrial = async () => {
  try {
    const { data } = await API.post("/subscription/start-trial");
    return data;
  } catch (error) {
    console.error("Error starting free trial:", error);
    throw error;
  }
};

// ⭐ Get active NEET plans (dynamic from database)
export const getActivePlans = async (platform) => {
  try {
    const query = platform ? `?platform=${platform}` : '';
    const { data } = await API.get(`/subscription/plans${query}`);
    return data;
  } catch (error) {
    console.error("Error fetching active plans:", error);
    throw error;
  }
};

// ⭐ Validate subscription status
export const validateSubscription = async () => {
  try {
    const { data } = await API.get("/subscription/validate");
    return data;
  } catch (error) {
    if (error.response && error.response.status === 404) {
      return { status: 'REGISTERED', premiumExpiry: null, trialEndsAt: null };
    }
    console.error("Error validating subscription:", error);
    throw error;
  }
};

// ⭐ Create Razorpay order — backend expects { plan: "NEET_2026" }
export const createRazorpayOrder = async (planCode, priceId, coupon) => {
  try {
    const { data } = await API.post("/subscription/razorpay/create-order", {
      plan: planCode,
      priceId,
      ...(coupon ? { coupon } : {}),
    });
    return data;
  } catch (error) {
    console.error("Error creating Razorpay order:", error.response?.data || error.message);
    throw error;
  }
};

export const fetchFreeMaterialChapters = async (subjectId) => {
  const { data } = await API.get(`/freematerials/chapters/${subjectId}`);
  return data;
};

export const getAppSettings = async () => {
  const { data } = await API.get("/settings");
  return data;
};

// scope: 'PREMIUM' (default) or 'TEST_SERIES' (test-series-only coupons).
export const validateCoupon = async (code, planCode, planPrice, scope = 'PREMIUM') => {
  const { data } = await API.post("/coupons/validate", { code, plan: planCode, planPrice, scope });
  return data;
};

export const createCombinedOrder = async ({ planCode, priceId, testPackageIds, includeBundle = false, coupon }) => {
  const { data } = await API.post("/subscription/razorpay/create-combined-order", {
    plan: planCode,
    priceId,
    testPackageIds,
    includeBundle,
    ...(coupon ? { coupon } : {}),
  });
  return data;
};

export const verifyCombinedPayment = async ({ orderId, paymentId, signature, planCode, testPackageIds, includeBundle = false }) => {
  const { data } = await API.post("/subscription/razorpay/verify-combined", {
    orderId,
    paymentId,
    signature,
    plan: planCode,
    testPackageIds,
    includeBundle,
  });
  return data;
};

// ⭐ Verify Razorpay payment — backend expects { orderId, paymentId, signature, plan }
export const verifyRazorpayPayment = async ({ orderId, paymentId, signature, planCode }) => {
  try {
    const { data } = await API.post("/subscription/razorpay/verify", {
      orderId,
      paymentId,
      signature,
      plan: planCode,
    });
    return data;
  } catch (error) {
    console.error("Error verifying Razorpay payment:", error.response?.data || error.message);
    throw error;
  }
};

// Profile
export const getMe = () => API.get("/users/me");

// Delete my account (self-service — permanently anonymizes and closes the account)
export const deleteAccount = () => API.delete("/users/me");

// Upload Profile Image
export const uploadProfileImage = async (userId, imageUri) => {
  try {
    const formData = new FormData();
    formData.append('profile', {
      uri: imageUri,
      type: 'image/jpeg',
      name: 'profile.jpg',
    });

    const { data } = await API.put(`/users/update-profile/${userId}`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    return data;
  } catch (error) {
    console.error("Error uploading profile image:", error);
    throw error;
  }
};

// Banners
export const fetchBanners = async (section = 'HOME') => {
  try {
    const { data } = await API.get(`/banners?section=${section}`);
    return data;
  } catch (err) {
    console.error("Error fetching banners:", err);
    throw err;
  }
};

export const fetchUpsellBanners = async (targetUser = 'ALL') => {
  const { data } = await API.get(`/banners?section=UPSELL&targetUser=${targetUser}`);
  return data;
};

export const fetchErrorBook = async () => {
  try {

    const userId = await storage.get('userId');
    if (!userId) return [];
    const { data } = await API.get(`/error-book/${userId}`);
    return data;
  } catch (err) {
    console.error('Error fetching error book:', err);
    return [];
  }
};

export const rebuildErrorBook = async () => {
  try {
    const userId = await storage.get('userId');
    if (!userId) return;
    await API.post(`/error-book/${userId}/rebuild`);
  } catch (err) {
    console.error('Error rebuilding error book:', err);
  }
};

export const removeFromErrorBook = async (questionId) => {
  try {
    const userId = await storage.get('userId');
    if (!userId) return;
    await API.delete(`/error-book/${userId}/question/${questionId}`);
  } catch (err) {
    console.error('Error removing from error book:', err);
  }
};

// ─────────────────────────────────────────────
// TEST SERIES
// ─────────────────────────────────────────────
export const fetchTestSeriesPackages = async () => {
  const { data } = await API.get('/test-series/user/packages');
  return data;
};

export const fetchTestSeriesTests = async (packageId) => {
  const { data } = await API.get(`/test-series/user/packages/${packageId}/tests`);
  return data;
};

export const fetchTodaysDailyChallenge = async () => {
  const { data } = await API.get('/test-series/user/daily-challenge/today');
  return data;
};

export const fetchTestSeriesPlay = async (testId) => {
  const { data } = await API.get(`/test-series/user/tests/${testId}/play`);
  return data;
};

export const createTestSeriesOrder = async (packageId, purchaseType = 'ETEST', coupon) => {
  const { data } = await API.post('/test-series/payment/create-order', { packageId, purchaseType, ...(coupon ? { coupon } : {}) });
  return data;
};

export const verifyTestSeriesPayment = async (payload) => {
  const { data } = await API.post('/test-series/payment/verify', payload);
  return data;
};

export const fetchMyTSPurchases = async () => {
  const { data } = await API.get('/test-series/payment/my-purchases');
  return data;
};

export const fetchBundlePrice = async () => {
  const { data } = await API.get('/test-series/bundle/price');
  return data;
};

export const createBundleOrder = async (purchaseType = 'ETEST', coupon) => {
  const { data } = await API.post('/test-series/bundle/payment/create-order', { purchaseType, ...(coupon ? { coupon } : {}) });
  return data;
};

export const verifyBundlePayment = async (payload) => {
  const { data } = await API.post('/test-series/bundle/payment/verify', payload);
  return data;
};

export const getMyTestRanks = async () => {
  const { data } = await API.get('/test-series/results/ranks');
  return data; // { [testId]: { rank, total } }
};

export const saveTestResult = async (payload) => {
  const { data } = await API.post('/test-series/results', payload);
  return data;
};

export const getTestResult = async (testId) => {
  const { data } = await API.get(`/test-series/results/${testId}`);
  return data;
};

export const getUserTestResults = async () => {
  const { data } = await API.get('/test-series/results');
  return data;
};

export const updateReattemptAnswers = async (testId, userAnswers) => {
  const { data } = await API.patch(`/test-series/results/${testId}/reattempt`, { userAnswers });
  return data;
};

export const fetchSubscriptionFeatures = async () => {
  const { data } = await API.get('/subscription-features/');
  return data;
};

export default API;
