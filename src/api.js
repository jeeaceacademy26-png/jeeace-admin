import { signInHeaders } from './auth'

const BASE = import.meta.env.VITE_API_URL || 'https://jeeace-backend-production.up.railway.app/api';

function adminPhone() { return localStorage.getItem('adminPhone') || ''; }
function coachingId() { return localStorage.getItem('coachingId') || ''; }

// Every request says who is signed in and which institute they run; the
// server checks both. A lost sign-in sends the owner back to the login page.
async function request(method, path, body) {
  const headers = { ...(await signInHeaders()) };
  if (coachingId()) headers['x-coaching-id'] = coachingId();
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${path}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 401 && coachingId()) {
    localStorage.clear();
    window.location.assign('/login');
  }
  if (!res.ok) {
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* not JSON */ }
    const err = new Error((data && data.error) || text || `Error ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return res.json();
}

const get = (path) => request('GET', path);
const post = (path, body) => request('POST', path, body);
const put = (path, body) => request('PUT', path, body);
const del = (path, body = {}) => request('DELETE', path, body);

// ── Auth ──────────────────────────────────────────────────────────────────────
// Call after the OTP step; [coachingCode] only when the number runs more
// than one institute.
export const login = (coachingCode) =>
  post('/coaching/admin/login', coachingCode ? { coachingCode } : {});

// ── Dashboard ─────────────────────────────────────────────────────────────────
export const getDashboard = () =>
  get(`/coaching/dashboard/${coachingId()}`);

// ── Batches ───────────────────────────────────────────────────────────────────
export const getBatches = () =>
  get(`/coaching/batches?coachingId=${coachingId()}`);

export const createBatch = (name, batchCode, examId) =>
  post('/coaching/batches', {
    id: `${coachingId()}-${Date.now()}`,
    coachingId: coachingId(), name, batchCode, examId,
  });

// ── Students ──────────────────────────────────────────────────────────────────
export const getStudents = (batchId) =>
  get(`/coaching/students?batchId=${batchId}`);

export const bulkEnroll = (batchId, phones) =>
  post('/coaching/students/bulk', {
    coachingId: coachingId(), batchId, phones, adminPhone: adminPhone(),
  });

export const resetDevice = (phone, batchId) =>
  post('/coaching/device-reset', {
    studentPhone: phone, batchId, coachingId: coachingId(), adminPhone: adminPhone(),
  });

// ── Announcements ─────────────────────────────────────────────────────────────
export const getAnnouncements = (batchId) =>
  get(`/coaching/announcements?coachingId=${coachingId()}&batchId=${batchId}`);

export const postAnnouncement = (batchId, text, isPinned) =>
  post('/coaching/announcements', {
    coachingId: coachingId(), batchId, text, isPinned,
    postedBy: adminPhone(),
  });

// ── Tests ─────────────────────────────────────────────────────────────────────
export const getTests = (batchId) =>
  get(`/coaching/tests?batchId=${batchId}&phone=${adminPhone()}`);

export const getTest = (testId) =>
  get(`/coaching/tests/${testId}?phone=${adminPhone()}`);

export const createTest = (batchId, data) =>
  post('/coaching/tests', { coachingId: coachingId(), batchId, ...data });

export const deleteTest = (testId) =>
  del(`/coaching/tests/${testId}`);

export const getTestAttempts = (testId, batchId) =>
  get(`/coaching/tests/${testId}/attempts?batchId=${batchId}`);

export const searchQuestions = (params) => {
  const q = new URLSearchParams(params).toString();
  return get(`/questions/random?${q}`);
};

// ── Schedule ──────────────────────────────────────────────────────────────────
export const getSchedule = (batchId) =>
  get(`/coaching/schedule?batchId=${batchId}`);

export const addSlot = (batchId, slot) =>
  post('/coaching/schedule', { batchId, ...slot });

export const deleteSlot = (slotId) =>
  del(`/coaching/schedule/${slotId}`);

// ── Materials ─────────────────────────────────────────────────────────────────
export const getMaterials = (batchId) =>
  get(`/coaching/materials?batchId=${batchId}`);

export const addMaterial = (batchId, data) =>
  post('/coaching/materials', {
    coachingId: coachingId(), batchId, uploadedBy: adminPhone(), ...data,
  });

export const deleteMaterial = (materialId) =>
  del(`/coaching/materials/${materialId}`);

// ── Syllabus ──────────────────────────────────────────────────────────────────
export const getSyllabus = (batchId) =>
  get(`/coaching/syllabus?batchId=${batchId}`);

export const updateSyllabus = (id, coverage, completed) =>
  put(`/coaching/syllabus/${id}`, { coveragePct: coverage, completed });

// ── Attendance ────────────────────────────────────────────────────────────────
export const getAttendance = (batchId, date) =>
  get(`/coaching/attendance?batchId=${batchId}&date=${date}`);

export const markAttendance = (batchId, date, records) =>
  post('/coaching/attendance', { batchId, date, records });

// ── DPPs ─────────────────────────────────────────────────────────────────────
export const getDpps = (batchId) =>
  get(`/dpp/batch/${batchId}`);

export const createDpp = (batchId, data) =>
  post('/dpp', { coachingId: coachingId(), batchId, createdBy: adminPhone(), ...data });

export const deleteDpp = (dppId) =>
  del(`/dpp/${dppId}`);

// ── Analytics ─────────────────────────────────────────────────────────────────
export const getLeaderboard = (batchId) =>
  get(`/coaching/leaderboard?batchId=${batchId}&phone=${adminPhone()}`);

export const getScoreHistory = (batchId) =>
  get(`/coaching/score-history?batchId=${batchId}&phone=${adminPhone()}`);

// ── Fee Management ────────────────────────────────────────────────────────────
export const getFeePlans = (batchId) =>
  get(`/fee/plans?batchId=${batchId}`);

export const createFeePlan = (batchId, data) =>
  post('/fee/plans', { coachingId: coachingId(), batchId, ...data });

export const deleteFeePlan = (id) =>
  del(`/fee/plans/${id}`);

export const assignFeePlan = (phone, batchId, feePlanId) =>
  post('/fee/assign', { phone, batchId, feePlanId });

export const getFeeStatus = (batchId) =>
  get(`/fee/status?batchId=${batchId}`);

export const getFeePayments = (batchId) =>
  get(`/fee/payments?batchId=${batchId}`);

export const confirmPayment = (paymentId, confirmedBy) =>
  post('/fee/confirm', { paymentId, confirmedBy });

// ── Doubts ────────────────────────────────────────────────────────────────────
// ── Report Card ───────────────────────────────────────────────────────────────
export const getReportCard = (phone, batchId) =>
  get(`/coaching/report-card?phone=${encodeURIComponent(phone)}&batchId=${encodeURIComponent(batchId)}`);

// ── Doubts ────────────────────────────────────────────────────────────────────
export const getDoubts = (batchId, status) =>
  get(`/coaching/doubts?batchId=${batchId}${status ? `&status=${status}` : ''}`);

export const replyDoubt = (doubtId, text) =>
  post(`/coaching/doubts/${doubtId}/reply`, { repliedBy: adminPhone(), text });

export const closeDoubt = (doubtId) =>
  put(`/coaching/doubts/${doubtId}/close`, {});
