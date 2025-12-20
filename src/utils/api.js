// utils/api.js
import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Buffer } from "buffer";
import { navigationRef } from "../navigation/RootNavigation";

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
  baseURL: "https://mitoslearning.in/api",
});
const REFRESH_URL = "/auth/refresh";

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
 *  SIMPLE IN-MEMORY CACHE
 *  ======================= */
const apiCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

const fetchWithCache = async (key, fetcher) => {
  const cached = apiCache.get(key);
  if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
    // console.log(`🚀 Serving ${key} from cache`);
    return cached.data;
  }
  const data = await fetcher();
  apiCache.set(key, { data, timestamp: Date.now() });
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

async function callRefresh() {
  const rt = await storage.get("refreshToken");
  if (!rt) throw new Error("No refresh token");

  const res = await axios.post(`${API.defaults.baseURL}${REFRESH_URL}`, {
    refreshToken: rt,
  });
  const newAT = res?.data?.accessToken;
  const newRT = res?.data?.refreshToken || rt;
  if (!newAT) throw new Error("Refresh failed: no accessToken in response");

  await setTokens(newAT, newRT);
  return newAT;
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
  (error) => Promise.reject(error)
);

API.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error;
    if (!response) return Promise.reject(error);
    if (config.__isRetry) return Promise.reject(error);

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

export const verifyWhatsappOtp = async (phoneNumber, otp, registrationFields = null) => {
  phoneNumber = normalizePhone(phoneNumber);

  const payload = {
    phoneNumber,
    otp,
    ...(registrationFields || {}), // { name, email, className } for new users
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

export const verifyEmailOtp = async (email, otp, registrationFields = null) => {
  const payload = {
    email,
    otp,
    ...(registrationFields || {}), // { name, phoneNumber, className }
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
// Subjects / Portions
export const fetchSubjects = () =>
  fetchWithCache("subjects", async () => (await API.get("/subjects")).data);

export const fetchPortions = () =>
  fetchWithCache("portions", async () => (await API.get("/portions")).data);
export const fetchSubjectsByPortions = async (portionId) =>
  (await API.get(`/subjects/subject/${portionId}`)).data;

// Chapters / Topics
export const fetchChaptersBySubject = (subjectId) =>
  fetchWithCache(`chapters_${subjectId}`, async () => (await API.get(`/chapters/chapter/${subjectId}`)).data);
export const fetchChapter = async (chapterId) =>
  (await API.get(`/chapters/chapter/${chapterId}`)).data;
export const fetchChapterTopics = async (chapterId) =>
  (await API.get(`/topics/chapter/${chapterId}`)).data;
export const fetchTopicsWithPDF = (chapterId) =>
  API.get(`/pdf/chapters/${chapterId}/topics-with-topic-pdfs`);
export const fetchTopics = (chapterId) => API.get(`/topics/topic/${chapterId}`);
export const fetchQuestionType = () => API.get("/question-types");

// Questions
export const fetchQuestionBychapter = (chapterId) =>
  API.get(`/questions/chapter/${chapterId}`);
export const fetchQuestionByTopic = (topicId) =>
  API.get(`/questions/topic/${topicId}`);
export const fetchQuestionByType = (typeId) =>
  API.get(`/questions/topic/${typeId}`);
export const fetchQuestion = (topicId) => API.get(`/questions?topicId=${topicId}`);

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

// Full test
export const fetchFullTestQuestion = () => API.get(`/questions/fulltest`);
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
export const fetchLeaderBoard = async () =>
  (await API.get(`/tests/leaders`)).data;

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

// Wrong-question reports
export const reportWrongQuestion = async (questionId, reason) =>
  (await API.post("/wrong-reports", { questionId, reason })).data;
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
 *  FREE MATERIALS
 *  ======================= */

// Get all free materials by subject
// Get all free materials by subject
export const fetchFreeMaterialsBySubject = async (subjectId) => {
  return fetchWithCache(`free_materials_subject_${subjectId}`, async () => {
    try {
      const { data } = await API.get(`/freematerials/subject/${subjectId}`);
      return data;
    } catch (error) {
      console.error("Error fetching free materials by subject:", error);
      throw error;
    }
  });
};

// Get all free materials by chapter
// Get all free materials by chapter
export const fetchFreeMaterialsByChapter = async (chapterId) => {
  return fetchWithCache(`free_materials_chapter_${chapterId}`, async () => {
    try {
      const { data } = await API.get(`/freematerials/chapter/${chapterId}`);
      return data;
    } catch (error) {
      console.error("Error fetching free materials by chapter:", error);
      throw error;
    }
  });
};

/** =======================
 *  NOTIFICATION APIs
 *  ======================= */

// Save FCM token from app
export const saveFcmToken = async (fcmToken) => {
  try {
    const { data } = await API.post("/users/save-fcm-token", { fcmToken });
    return data;
  } catch (error) {
    console.error("Error saving FCM token:", error);
    throw error;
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
  isSandbox,
}) => {
  try {
    const { data } = await API.post("/subscription/apple/verify", {
      receiptData,
      isSandbox,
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

// ⭐ Create Razorpay order
export const createRazorpayOrder = async (planType) => {
  try {
    const { data } = await API.post("/subscription/razorpay/create-order", { planType });
    return data;
  } catch (error) {
    console.error("Error creating Razorpay order:", error);
    throw error;
  }
};

// ⭐ Verify Razorpay payment
export const verifyRazorpayPayment = async (paymentData) => {
  try {
    const { data } = await API.post("/subscription/razorpay/verify", paymentData);
    return data;
  } catch (error) {
    console.error("Error verifying Razorpay payment:", error);
    throw error;
  }
};

// Profile
export const getMe = () => API.get("/users/me");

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
export const fetchBanners = async () => (await API.get("/banners")).data;

export default API;
