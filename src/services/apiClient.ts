import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { getVietnameseErrorMessage, isRawTechnicalError } from '../utils/errorMessage';

// Backend context path chuẩn: http://localhost:8080/nextgen/api/v1
export const API_BASE_URL =
  import.meta.env?.VITE_API_BASE_URL || 'http://localhost:8080/nextgen/api/v1';

export function getStoredUser(): { userId?: number; fullName?: string; phone?: string; email?: string; role?: string } {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem('nextpick_user_v2') || localStorage.getItem('auth_user');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Single-flight Refresh Token Promise dùng chung cho Axios interceptor & Portal SSE
let refreshPromise: Promise<string> | null = null;

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
  _skipAuthHeader?: boolean;
};

const stripAuthorizationHeader = (headers?: RetryableRequestConfig['headers']) => {
  if (!headers) return;
  if (typeof (headers as any).delete === 'function') {
    (headers as any).delete('Authorization');
  }
  delete (headers as any).Authorization;
};

const clearSessionAndNotify = (reason?: string) => {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('nextpick_user_v2');
  window.dispatchEvent(new CustomEvent('auth:session-expired', { detail: { reason } }));
};

export const refreshAccessToken = async (): Promise<string> => {
  if (refreshPromise) {
    return refreshPromise;
  }

  const tokenBeforeRefresh = localStorage.getItem('access_token');
  const legacyRefreshToken = localStorage.getItem('refresh_token');
  const hasSession = Boolean(
    tokenBeforeRefresh ||
      legacyRefreshToken ||
      localStorage.getItem('nextpick_user_v2')
  );

  if (!hasSession) {
    return Promise.reject(new Error('Không có phiên đăng nhập để gia hạn.'));
  }

  refreshPromise = (async () => {
    try {
      if (import.meta.env?.DEV) {
        console.log(`[API REFRESH] 🔄 Đang làm mới Access Token từ ${API_BASE_URL}/auth/refresh-token`);
      }
      const refreshResponse = await axios.post(
        `${API_BASE_URL}/auth/refresh-token`,
        legacyRefreshToken ? { refreshToken: legacyRefreshToken } : {},
        {
          headers: { 'Content-Type': 'application/json' },
          withCredentials: true,
          timeout: 15000,
        }
      );

      const newAccessToken = refreshResponse.data?.data?.accessToken;
      if (!newAccessToken) {
        throw new Error('Phiên đăng nhập không thể gia hạn. Vui lòng đăng nhập lại.');
      }

      localStorage.setItem('access_token', newAccessToken);
      localStorage.removeItem('refresh_token');
      return newAccessToken;
    } catch (refreshErr: any) {
      const refreshData = refreshErr?.response?.data;
      const lockReason =
        refreshData?.error === 'USER_LOCKED'
          ? (refreshData?.reason || refreshData?.message)
          : undefined;
      const currentToken = localStorage.getItem('access_token');
      if (!lockReason && currentToken && currentToken !== tokenBeforeRefresh) {
        return currentToken;
      }
      clearSessionAndNotify(lockReason);
      throw refreshErr;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

// Request Interceptor: Tự động đính kèm accessToken và log URL gọi thực tế
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const reqConfig = config as RetryableRequestConfig;
    if (reqConfig._skipAuthHeader) {
      stripAuthorizationHeader(reqConfig.headers);
    } else {
      const token = localStorage.getItem('access_token');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    // In log gọn trong DEV để tránh tràn bộ nhớ console và chậm render
    if (import.meta.env.DEV) {
      const fullUrl = `${config.baseURL || ''}${config.url || ''}`;
      console.log(`[API REQUEST] 🚀 ${config.method?.toUpperCase()} ${fullUrl}`);
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Xử lý 401 Silent Refresh Token & cưỡng chế đăng xuất khi bị khóa
apiClient.interceptors.response.use(
  (response) => {
    if (import.meta.env.DEV) {
      const fullUrl = `${response.config.baseURL || ''}${response.config.url || ''}`;
      console.log(`[API RESPONSE] ✅ ${response.status} ${fullUrl}`);
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    const fullUrl = originalRequest ? `${originalRequest.baseURL || ''}${originalRequest.url || ''}` : '';
    console.warn(`[API ERROR] ❌ ${error.response?.status || 'NETWORK_ERROR'} ${fullUrl}`, error.response?.data || error.message);

    if (!error.response || !originalRequest) {
      return Promise.reject(error);
    }

    const status = error.response.status;
    const responseData = error.response.data as any;
    const requestUrl = originalRequest.url || '';

    const isPublicAuthFlow =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/register') ||
      requestUrl.includes('/auth/forgot') ||
      requestUrl.includes('/auth/reset-password');

    if (status === 403 && responseData?.error === 'USER_LOCKED' && !isPublicAuthFlow) {
      clearSessionAndNotify(responseData?.reason || responseData?.message);
      return Promise.reject(error);
    }

    // Nếu access token hết hạn khiến Spring OAuth2 Resource Server từ chối /auth/logout với 401,
    // thử lại ĐÚNG 1 lần không đính kèm Authorization (giữ cookie HttpOnly & refreshToken nếu có) để xóa phiên sạch sẽ.
    if (status === 401 && requestUrl.includes('/auth/logout') && !originalRequest._retry) {
      originalRequest._retry = true;
      originalRequest._skipAuthHeader = true;
      originalRequest.withCredentials = true;
      stripAuthorizationHeader(originalRequest.headers);
      const legacyRefreshToken = localStorage.getItem('refresh_token');
      if (!originalRequest.data && legacyRefreshToken) {
        originalRequest.data = { refreshToken: legacyRefreshToken };
      }
      return apiClient(originalRequest);
    }

    // Bỏ qua nếu lỗi 401 xảy ra ở chính endpoint refresh-token, logout hoặc các bước login
    const isAuthEndpoint =
      requestUrl.includes('/auth/refresh-token') ||
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/logout');

    if (status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      const hasSession = Boolean(
        localStorage.getItem('access_token') ||
          localStorage.getItem('refresh_token') ||
          localStorage.getItem('nextpick_user_v2')
      );

      if (!refreshPromise && !hasSession) {
        return Promise.reject(error);
      }

      originalRequest._retry = true;
      try {
        const newAccessToken = await refreshAccessToken();
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        }
        return apiClient(originalRequest);
      } catch (refreshErr) {
        return Promise.reject(refreshErr);
      }
    }

    const errResponseData = error?.response?.data as { message?: string } | undefined;
    if (
      error &&
      typeof error.message === 'string' &&
      isRawTechnicalError(error.message) &&
      !errResponseData?.message
    ) {
      error.message = getVietnameseErrorMessage(error, 'Không thể kết nối đến máy chủ. Vui lòng thử lại.');
    }

    return Promise.reject(error);
  }
);
