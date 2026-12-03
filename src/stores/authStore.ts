import { create } from 'zustand';
import { UserProfile, UserAddress, parseAddressComponents } from '../types/user';
import {
  AuthUserDTO,
  LoginInitiateData,
  LoginVerifyOtpData,
  LoginResendOtpData,
  RegisterInitiateRequest,
  RegisterInitiateData,
  RegisterVerifyOtpData,
  RegisterResendOtpData,
  ForgotPasswordData,
  ResetPasswordRequest,
  ForgotResendOtpData,
} from '../types/auth';
import { authService } from '../services/authService';
import { userService } from '../services/userService';
import { useCartStore } from './cartStore';
import { useWishlistStore } from './wishlistStore';
import { useNotificationStore } from './notificationStore';

export interface RegisterPayload {
  fullName: string;
  phone: string;
  email: string;
  password?: string;
  province?: string;
  district?: string;
  ward?: string;
  addressLine?: string;
}

interface AuthStore {
  user: UserProfile | null;
  token: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // 12 Full Auth APIs Actions
  initiateLogin: (identity: string, password: string) => Promise<LoginInitiateData>;
  verifyLoginOtp: (sessionToken: string, otpCode: string) => Promise<LoginVerifyOtpData>;
  resendLoginOtp: (sessionToken: string) => Promise<LoginResendOtpData>;

  initiateRegister: (data: RegisterInitiateRequest) => Promise<RegisterInitiateData>;
  verifyRegisterOtp: (registrationToken: string, otpCode: string) => Promise<RegisterVerifyOtpData>;
  resendRegisterOtp: (registrationToken: string) => Promise<RegisterResendOtpData>;

  forgotPassword: (identity: string) => Promise<ForgotPasswordData>;
  resetPassword: (payload: ResetPasswordRequest) => Promise<{ success?: boolean; message?: string }>;
  resendForgotOtp: (resetToken: string) => Promise<ForgotResendOtpData>;

  logout: () => Promise<void>;
  fetchMe: () => Promise<UserProfile | null>;
  fetchProfile: () => Promise<UserProfile | null>;
  fetchAddresses: () => Promise<UserAddress[]>;

  // Storefront Helper Actions
  updateProfile: (fullName: string, email: string, phone?: string) => void;
  addAddress: (address: Omit<UserAddress, 'addressId'>) => void;
  updateAddress: (addressId: number, address: Partial<UserAddress>) => void;
  setDefaultAddress: (addressId: number) => void;
  deleteAddress: (addressId: number) => void;
  changePassword: (currentPass: string, newPass: string, confirmNewPass?: string) => Promise<{ success: boolean; message: string }>;
}

const STORAGE_USER_KEY = 'nextpick_user_v2';
const STORAGE_ACCESS_TOKEN_KEY = 'access_token';
const STORAGE_REFRESH_TOKEN_KEY = 'refresh_token';
let logoutPromise: Promise<void> | null = null;

const clearSensitiveClientStorage = () => {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith('ng_db_') ||
          key.startsWith('reviewed_item_') ||
          key === 'reviewed_order_item_ids')
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore storage access errors
  }
  try {
    sessionStorage.removeItem('nextpick_buynow_item');
  } catch {
    // Ignore storage access errors
  }
};

const getStoredUser = (): UserProfile | null => {
  try {
    const raw = localStorage.getItem(STORAGE_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.userId !== undefined && parsed.userId !== null) {
      parsed.userId = Number(parsed.userId);
    }
    return parsed;
  } catch {
    return null;
  }
};

export const useAuthStore = create<AuthStore>((set, get) => {
  // Lắng nghe phiên làm việc hết hạn từ interceptor
  if (typeof window !== 'undefined') {
    window.addEventListener('auth:session-expired', () => {
      localStorage.removeItem(STORAGE_USER_KEY);
      localStorage.removeItem(STORAGE_ACCESS_TOKEN_KEY);
      localStorage.removeItem(STORAGE_REFRESH_TOKEN_KEY);
      clearSensitiveClientStorage();
      set({ user: null, token: null, refreshToken: null, isAuthenticated: false });
      useCartStore.getState().switchUser(null);
      useWishlistStore.getState().switchUser(null);
      useNotificationStore.getState().clearOnLogout();
    });

    // Đồng bộ phiên giữa nhiều tab cùng trình duyệt (tránh tab cũ gửi nhầm token của tài khoản khác).
    window.addEventListener('storage', (event) => {
      if (
        event.key !== null &&
        event.key !== STORAGE_ACCESS_TOKEN_KEY &&
        event.key !== STORAGE_USER_KEY
      ) {
        return;
      }
      const nextToken = localStorage.getItem(STORAGE_ACCESS_TOKEN_KEY);
      const nextUser = getStoredUser();
      const prevUserId = get().user?.userId ?? null;
      const nextUserId = nextToken && nextUser ? Number(nextUser.userId) : null;

      set({
        user: nextToken && nextUser ? nextUser : null,
        token: nextToken,
        refreshToken: null,
        isAuthenticated: !!(nextToken && nextUser),
      });

      if (nextUserId !== prevUserId) {
        if (nextUserId) {
          useCartStore.getState().syncOnLogin(nextUserId);
          useWishlistStore.getState().switchUser(nextUserId);
        } else {
          useCartStore.getState().switchUser(null);
          useWishlistStore.getState().switchUser(null);
          useNotificationStore.getState().clearOnLogout();
        }
      }
    });
  }

  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_REFRESH_TOKEN_KEY);
  }
  const initialUser = getStoredUser();
  const initialToken = localStorage.getItem(STORAGE_ACCESS_TOKEN_KEY);

  const commitAuthenticatedSession = (
    userDto: AuthUserDTO,
    accessToken: string,
    _newRefreshToken?: string
  ) => {
    const profile: UserProfile = {
      userId: Number(userDto.userId),
      fullName: userDto.fullName,
      email: userDto.email,
      phone: userDto.phone,
      role: userDto.role,
      status: userDto.status,
      addresses: [],
    };

    localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(profile));
    localStorage.setItem(STORAGE_ACCESS_TOKEN_KEY, accessToken);
    localStorage.removeItem(STORAGE_REFRESH_TOKEN_KEY);

    set({
      user: profile,
      token: accessToken,
      refreshToken: null,
      isAuthenticated: true,
    });

    // Bảng 14 Carts: Đồng bộ giỏ hàng và danh sách yêu thích khi đăng nhập
    useCartStore.getState().syncOnLogin(profile.userId);
    useWishlistStore.getState().switchUser(profile.userId);
  };

  return {
    user: initialUser,
    token: initialToken,
    refreshToken: null,
    isAuthenticated: !!(initialToken && initialUser),
    isLoading: false,
    error: null,

    // API 1: Khởi tạo Đăng nhập (gửi OTP hoặc đăng nhập trực tiếp tùy cấu hình backend)
    initiateLogin: async (identity: string, password: string) => {
      set({ isLoading: true, error: null });
      try {
        const res = await authService.loginInitiate({ identity, password });
        set({ isLoading: false });
        if (!res.data) throw new Error(res.message || 'Lỗi gửi yêu cầu đăng nhập');
        if (res.data.accessToken && res.data.user) {
          commitAuthenticatedSession(res.data.user, res.data.accessToken, res.data.refreshToken);
        }
        return res.data;
      } catch (err: any) {
        set({ isLoading: false, error: err.message || 'Lỗi đăng nhập' });
        throw err;
      }
    },

    // API 2: Xác thực OTP Đăng nhập
    verifyLoginOtp: async (sessionToken: string, otpCode: string) => {
      set({ isLoading: true, error: null });
      try {
        const res = await authService.loginVerifyOtp({ sessionToken, otpCode });
        set({ isLoading: false });
        if (!res.data) throw new Error(res.message || 'Xác thực OTP thất bại');

        const { user: userDto, accessToken, refreshToken: newRefreshToken } = res.data;
        commitAuthenticatedSession(userDto, accessToken, newRefreshToken);

        return res.data;
      } catch (err: any) {
        set({ isLoading: false, error: err.message || 'Mã OTP không hợp lệ' });
        throw err;
      }
    },

    // API 3: Gửi lại OTP Đăng nhập
    resendLoginOtp: async (sessionToken: string) => {
      try {
        const res = await authService.loginResendOtp({ sessionToken });
        if (!res.data) throw new Error(res.message || 'Không thể gửi lại mã OTP');
        return res.data;
      } catch (err: any) {
        throw err;
      }
    },

    // API 4: Khởi tạo Đăng ký
    initiateRegister: async (data: RegisterInitiateRequest) => {
      set({ isLoading: true, error: null });
      try {
        const res = await authService.registerInitiate(data);
        set({ isLoading: false });
        if (!res.data) throw new Error(res.message || 'Lỗi gửi yêu cầu đăng ký');
        return res.data;
      } catch (err: any) {
        set({ isLoading: false, error: err.message || 'Lỗi đăng ký' });
        throw err;
      }
    },

    // API 5: Xác thực OTP Đăng ký & Kích hoạt tài khoản
    verifyRegisterOtp: async (registrationToken: string, otpCode: string) => {
      set({ isLoading: true, error: null });
      try {
        const res = await authService.registerVerifyOtp({ registrationToken, otpCode });
        set({ isLoading: false });
        if (!res.data) throw new Error(res.message || 'Xác thực kích hoạt thất bại');

        const { user: userDto, accessToken, refreshToken: newRefreshToken } = res.data;
        commitAuthenticatedSession(userDto, accessToken, newRefreshToken);

        return res.data;
      } catch (err: any) {
        set({ isLoading: false, error: err.message || 'Lỗi kích hoạt tài khoản' });
        throw err;
      }
    },

    // API 6: Gửi lại OTP Đăng ký
    resendRegisterOtp: async (registrationToken: string) => {
      try {
        const res = await authService.registerResendOtp({ registrationToken });
        if (!res.data) throw new Error(res.message || 'Lỗi gửi lại mã xác thực');
        return res.data;
      } catch (err: any) {
        throw err;
      }
    },

    // API 7: Yêu cầu Quên mật khẩu
    forgotPassword: async (identity: string) => {
      set({ isLoading: true, error: null });
      try {
        const res = await authService.forgotPassword({ identity });
        set({ isLoading: false });
        if (!res.data) throw new Error(res.message || 'Không thể tạo yêu cầu quên mật khẩu');
        return res.data;
      } catch (err: any) {
        set({ isLoading: false, error: err.message || 'Lỗi quên mật khẩu' });
        throw err;
      }
    },

    // API 8: Xác thực OTP & Đặt mật khẩu mới
    resetPassword: async (payload: ResetPasswordRequest) => {
      set({ isLoading: true, error: null });
      try {
        const res = await authService.resetPassword(payload);
        set({ isLoading: false });
        return { success: true, message: res.message || 'Đặt lại mật khẩu thành công!' };
      } catch (err: any) {
        set({ isLoading: false, error: err.message || 'Đặt lại mật khẩu thất bại' });
        throw err;
      }
    },

    // API 9: Gửi lại OTP Quên mật khẩu
    resendForgotOtp: async (resetToken: string) => {
      try {
        const res = await authService.forgotResendOtp({ resetToken });
        if (!res.data) throw new Error(res.message || 'Không thể gửi lại mã OTP');
        return res.data;
      } catch (err: any) {
        throw err;
      }
    },

    // API 11: Đăng xuất (single-flight để tránh gọi trùng hoặc xóa phiên lặp)
    logout: async () => {
      if (logoutPromise) {
        return logoutPromise;
      }
      logoutPromise = (async () => {
        try {
          await authService.logout();
        } catch (e) {
          console.warn('Logout API error:', e);
        } finally {
          localStorage.removeItem(STORAGE_USER_KEY);
          localStorage.removeItem(STORAGE_ACCESS_TOKEN_KEY);
          localStorage.removeItem(STORAGE_REFRESH_TOKEN_KEY);
          clearSensitiveClientStorage();
          set({ user: null, token: null, refreshToken: null, isAuthenticated: false });
          useCartStore.getState().switchUser(null);
          useWishlistStore.getState().switchUser(null);
          useNotificationStore.getState().clearOnLogout();
          logoutPromise = null;
        }
      })();
      return logoutPromise;
    },

    // API 12: GET /api/v1/auth/me (Lấy profile + địa chỉ mặc định)
    fetchMe: async () => {
      const token = localStorage.getItem(STORAGE_ACCESS_TOKEN_KEY);
      if (!token) {
        set({ user: null, isAuthenticated: false });
        return null;
      }
      try {
        const res = await authService.getMe();
        if (res.data) {
          const remoteUser = res.data;
          const current = get().user;
          let defaultAddr: UserAddress | undefined = undefined;
          if (remoteUser.defaultAddress) {
            const comp = parseAddressComponents(
              remoteUser.defaultAddress.addressLine,
              remoteUser.defaultAddress.provinceName || remoteUser.defaultAddress.province,
              remoteUser.defaultAddress.district,
              remoteUser.defaultAddress.wardName || remoteUser.defaultAddress.ward,
              remoteUser.defaultAddress.streetDetail
            );
            defaultAddr = {
              addressId: remoteUser.defaultAddress.addressId,
              recipientName: remoteUser.defaultAddress.recipientName,
              phone: remoteUser.defaultAddress.phone,
              provinceCode: remoteUser.defaultAddress.provinceCode || '',
              provinceName: remoteUser.defaultAddress.provinceName || comp.province,
              wardCode: remoteUser.defaultAddress.wardCode || '',
              wardName: remoteUser.defaultAddress.wardName || comp.ward,
              streetDetail: remoteUser.defaultAddress.streetDetail || comp.detail,
              province: remoteUser.defaultAddress.provinceName || comp.province,
              district: comp.district,
              ward: remoteUser.defaultAddress.wardName || comp.ward,
              addressLine: comp.detail,
              isDefault: true,
            };
          }

          const addresses: UserAddress[] = defaultAddr
            ? [
                defaultAddr,
                ...(current?.addresses.filter((a) => a.addressId !== defaultAddr.addressId) || []),
              ]
            : current?.addresses || [];

          const updatedUser: UserProfile = {
            userId: remoteUser.userId,
            fullName: remoteUser.fullName,
            email: remoteUser.email,
            phone: remoteUser.phone,
            role: remoteUser.role,
            status: remoteUser.status,
            addresses,
            defaultAddress: defaultAddr,
          };

          localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(updatedUser));
          set({ user: updatedUser, isAuthenticated: true });
          return updatedUser;
        }
      } catch (e: any) {
        // Nếu lỗi 401 hoặc tài khoản bị khóa (tránh gọi /auth/logout lại nếu interceptor đã xóa token)
        if ((e.statusCode === 401 || e.statusCode === 403) && localStorage.getItem(STORAGE_ACCESS_TOKEN_KEY)) {
          get().logout();
        }
      }
      return get().user;
    },

    // API 2.1: GET /api/v1/users/profile
    fetchProfile: async () => {
      try {
        const res = await userService.getProfile();
        if (res.data) {
          const u = get().user;
          const updatedUser: UserProfile = {
            ...(u || ({} as UserProfile)),
            userId: res.data.userId,
            fullName: res.data.fullName,
            email: res.data.email,
            phone: res.data.phone,
            role: res.data.role,
            status: res.data.status,
            createdAt: res.data.createdAt || u?.createdAt,
            updatedAt: res.data.updatedAt,
            addresses: u?.addresses || [],
            defaultAddress: u?.defaultAddress,
          };
          localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(updatedUser));
          set({ user: updatedUser });
          return updatedUser;
        }
      } catch (err) {
        console.warn('API getProfile error', err);
      }
      return get().user;
    },

    // API 2.3: GET /api/v1/users/addresses
    fetchAddresses: async () => {
      try {
        const res = await userService.getAddresses();
        if (res.data && Array.isArray(res.data)) {
          const u = get().user;
          if (u) {
            const parsedAddresses: UserAddress[] = res.data.map((a: any) => {
              const comp = parseAddressComponents(
                a.addressLine,
                a.provinceName || a.province,
                a.district,
                a.wardName || a.ward,
                a.streetDetail
              );
              return {
                addressId: a.addressId,
                recipientName: a.recipientName,
                phone: a.phone,
                provinceCode: a.provinceCode || '',
                provinceName: a.provinceName || comp.province,
                wardCode: a.wardCode || '',
                wardName: a.wardName || comp.ward,
                streetDetail: a.streetDetail || comp.detail,
                province: a.provinceName || comp.province,
                district: comp.district,
                ward: a.wardName || comp.ward,
                addressLine: comp.detail,
                isDefault: !!a.isDefault,
              };
            });
            const def = parsedAddresses.find((a) => a.isDefault);
            const updated: UserProfile = {
              ...u,
              addresses: parsedAddresses,
              defaultAddress: def,
            };
            localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(updated));
            set({ user: updated });
            return parsedAddresses;
          }
        }
      } catch (err) {
        console.warn('API getAddresses error', err);
      }
      return get().user?.addresses || [];
    },

    updateProfile: (fullName: string, email: string, phone?: string) => {
      const u = get().user;
      if (u) {
        const updated = { 
          ...u, 
          fullName: fullName.trim(), 
          email: email.trim(),
          phone: phone ? phone.trim() : u.phone 
        };
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(updated));
        set({ user: updated });
      }
    },

    addAddress: (addrData) => {
      const u = get().user;
      if (u) {
        const newAddr: UserAddress = {
          ...addrData,
          addressId: Date.now(),
          isDefault: u.addresses.length === 0 ? true : addrData.isDefault,
        };
        let list = [...u.addresses];
        if (newAddr.isDefault) {
          list = list.map((a) => ({ ...a, isDefault: false }));
        }
        list.push(newAddr);
        const updated = { ...u, addresses: list };
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(updated));
        set({ user: updated });
      }
    },

    updateAddress: (addressId: number, addrData: Partial<UserAddress>) => {
      const u = get().user;
      if (u) {
        let list = u.addresses.map((a) => {
          if (a.addressId === addressId) {
            return { ...a, ...addrData };
          }
          return a;
        });
        if (addrData.isDefault) {
          list = list.map((a) => ({
            ...a,
            isDefault: a.addressId === addressId,
          }));
        }
        const updated = { ...u, addresses: list };
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(updated));
        set({ user: updated });
      }
    },

    setDefaultAddress: (addressId: number) => {
      const u = get().user;
      if (u) {
        const list = u.addresses.map((a) => ({
          ...a,
          isDefault: a.addressId === addressId,
        }));
        const updated = { ...u, addresses: list };
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(updated));
        set({ user: updated });
      }
    },

    deleteAddress: (addressId: number) => {
      const u = get().user;
      if (u) {
        const list = u.addresses.filter((a) => a.addressId !== addressId);
        if (list.length > 0 && !list.some((a) => a.isDefault)) {
          list[0].isDefault = true;
        }
        const updated = { ...u, addresses: list };
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(updated));
        set({ user: updated });
      }
    },

    // API 13: PUT /api/v1/auth/change-password
    changePassword: async (currentPass: string, newPass: string, confirmNewPass?: string) => {
      const u = get().user;
      if (!u) {
        return { success: false, message: 'Bạn chưa đăng nhập.' };
      }

      try {
        const res = await authService.changePassword({
          currentPassword: currentPass,
          newPassword: newPass,
          confirmNewPassword: confirmNewPass || newPass,
        });

        // BE đã thu hồi toàn bộ phiên sau khi đổi mật khẩu -> dọn session local (không gọi logout API tránh 401)
        localStorage.removeItem(STORAGE_USER_KEY);
        localStorage.removeItem(STORAGE_ACCESS_TOKEN_KEY);
        localStorage.removeItem(STORAGE_REFRESH_TOKEN_KEY);
        clearSensitiveClientStorage();
        set({ user: null, token: null, refreshToken: null, isAuthenticated: false });
        useCartStore.getState().switchUser(null);
        useWishlistStore.getState().switchUser(null);
        useNotificationStore.getState().clearOnLogout();

        return {
          success: true,
          message: res.message || 'Đổi mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.',
        };
      } catch (err: any) {
        return {
          success: false,
          message: err.message || 'Đổi mật khẩu thất bại. Vui lòng kiểm tra lại.',
        };
      }
    },
  };
});
