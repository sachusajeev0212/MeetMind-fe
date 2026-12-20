import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
const TOKEN_KEY = "meetmind-token";

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export function getAuthToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch (error) {
    console.error("Unable to read the saved authentication session:", error);
    return null;
  }
}

export function saveAuthSession({ token }) {
  if (typeof token !== "string" || !token) {
    throw new Error("The server did not return an authentication token.");
  }
  window.sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearAuthSession() {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch (error) {
    console.error("Unable to clear the saved authentication session:", error);
  }
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000,
});

apiClient.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function toApiError(error) {
  if (error instanceof ApiError) return error;
  const status = error?.response?.status ?? 0;
  const data = error?.response?.data;
  const message =
    (data && typeof data === "object" && data.message) ||
    (typeof data === "string" && data.trim() && data.length < 300 ? data.trim() : "") ||
    error?.message ||
    (status ? `Request failed (${status}).` : "Unable to reach the server.");
  return new ApiError(message, status, data);
}

export async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    body,
    headers = {},
    onUploadProgress,
    params,
    signal,
  } = options;

  let data = body;
  const mergedHeaders = { ...headers };
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  if (typeof body === "string" && !isFormData) {
    try {
      data = JSON.parse(body);
    } catch {
      data = body;
    }
    if (!mergedHeaders["Content-Type"]) {
      mergedHeaders["Content-Type"] = "application/json";
    }
  } else if (body !== undefined && !isFormData && !mergedHeaders["Content-Type"]) {
    mergedHeaders["Content-Type"] = "application/json";
  }

  try {
    const response = await apiClient.request({
      url: path,
      method,
      data,
      params,
      headers: mergedHeaders,
      onUploadProgress,
      signal,
    });
    return response.status === 204 ? null : response.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export async function uploadRecordingFile(meetingId, file, onUploadProgress) {
  const formData = new FormData();
  formData.append("recording", file);
  return apiRequest(`/meetings/${meetingId}/recording`, {
    method: "POST",
    body: formData,
    onUploadProgress,
  });
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}
