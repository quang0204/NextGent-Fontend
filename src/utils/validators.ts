/**
 * Reusable validation utilities across storefront & portal forms
 */

export const VIETNAMESE_PHONE_REGEX = /^(0[3|5|7|8|9])+([0-9]{8})$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidVietnamesePhone = (phone?: string): boolean => {
  if (!phone) return false;
  return VIETNAMESE_PHONE_REGEX.test(phone.trim());
};

export const isValidEmail = (email?: string): boolean => {
  if (!email) return false;
  return EMAIL_REGEX.test(email.trim());
};

/**
 * Only allow relative in-app paths starting with a single `/` and free of schemes/backslashes.
 */
export const isSafeRedirectPath = (raw?: string | null): string => {
  if (!raw) return '/';
  const trimmed = raw.trim();
  if (
    !trimmed ||
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('://') ||
    trimmed.includes('\\')
  ) {
    return '/';
  }
  return trimmed;
};

const EXT_TO_IMAGE_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

export const normalizeImageMimeType = (mimeType?: string | null, fileName?: string): string => {
  const clean = (mimeType || '').trim().toLowerCase().split(';')[0].trim();
  if (clean === 'image/jpg') {
    return 'image/jpeg';
  }
  if (clean.startsWith('image/')) {
    return clean;
  }
  const ext = (fileName || '').split('.').pop()?.trim().toLowerCase();
  if (ext && EXT_TO_IMAGE_MIME[ext]) {
    return EXT_TO_IMAGE_MIME[ext];
  }
  return 'image/png';
};
