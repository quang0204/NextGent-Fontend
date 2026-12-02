import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { getVietnameseErrorMessage, isRawTechnicalError } from '../utils/errorMessage';

// Backend context path chuẩn: http://localhost:8080/nextgen/api/v1
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/nextgen/api/v1';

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

// Quản lý Refresh Token Queue
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Request Interceptor: Tự động đính kèm accessToken và log URL gọi thực tế
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('access_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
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

const clearSessionAndNotify = (reason?: string) => {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('nextpick_user_v2');
  window.dispatchEvent(new CustomEvent('auth:session-expired', { detail: { reason } }));
};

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
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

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

    // Bỏ qua nếu lỗi 401 xảy ra ở chính endpoint refresh-token, logout hoặc các bước login
    const isAuthEndpoint =
      requestUrl.includes('/auth/refresh-token') ||
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/logout');

    if (status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const legacyRefreshToken = localStorage.getItem('refresh_token');
      const hasSession = Boolean(
        localStorage.getItem('access_token') ||
          legacyRefreshToken ||
          localStorage.getItem('nextpick_user_v2')
      );

      if (!hasSession) {
        isRefreshing = false;
        return Promise.reject(error);
      }

      try {
        if (import.meta.env.DEV) {
          console.log(`[API REFRESH] 🔄 Đang làm mới Access Token từ ${API_BASE_URL}/auth/refresh-token`);
        }
        const refreshResponse = await axios.post(
          `${API_BASE_URL}/auth/refresh-token`,
          legacyRefreshToken ? { refreshToken: legacyRefreshToken } : {},
          {
            headers: { 'Content-Type': 'application/json' },
            withCredentials: true,
          }
        );

        const newAccessToken = refreshResponse.data?.data?.accessToken;

        if (newAccessToken) {
          localStorage.setItem('access_token', newAccessToken);
          localStorage.removeItem('refresh_token');
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          }
          processQueue(null, newAccessToken);
          return apiClient(originalRequest);
        } else {
          throw new Error('Phiên đăng nhập không thể gia hạn. Vui lòng đăng nhập lại.');
        }
      } catch (refreshErr: any) {
        processQueue(refreshErr, null);
        const refreshData = refreshErr?.response?.data;
        const lockReason =
          refreshData?.error === 'USER_LOCKED'
            ? (refreshData?.reason || refreshData?.message)
            : undefined;
        clearSessionAndNotify(lockReason);
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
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
