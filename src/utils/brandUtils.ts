const STORAGE_BASE_URL = (import.meta.env.VITE_STORAGE_BASE_URL || '').trim().replace(/\/+$/, '');

const buildStorageUrl = (path: string): string => {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return STORAGE_BASE_URL ? `${STORAGE_BASE_URL}${normalizedPath}` : normalizedPath;
};

const MINIO_BRAND_LOGOS: Record<string, string> = {
  apple: '/brands/brands/1/446bbd63-6d10-4009-8f6a-b00b55e89fd4-Apple_logo_black.svg',
  samsung: '/brands/brands/2/bbcd5610-2a04-4c41-ac54-53320f56c418-Samsung_old_logo_before_year_2015.svg.webp',
  xiaomi: '/brands/brands/3/bcc64df8-125d-479c-9eea-75ec88e8189c-images.png',
  sony: '/brands/brands/4/1a3dd88f-296b-437a-a454-bae91860c9d1-Sony_logo.svg',
  asus: '/brands/brands/5/33a9e35d-bf8d-4e8a-bb2c-c35e6488b179-ASUS_Corporate_Logo.svg.webp',
  anker: '/brands/brands/6/db4362ee-74ba-48db-8496-e1f74d0c963c-Anker_logo.svg.webp',
  marshall: '/brands/brands/7/974db7fb-bc24-4b43-9191-928d229edac6-Marshall_logo.svg.webp',
};

/**
 * Resolve MinIO logo URL from DB or fallback mapping
 */
export const resolveBrandLogo = (logoUrl?: string, brandName?: string): string | undefined => {
  if (logoUrl && logoUrl.trim() !== '') {
    if (logoUrl.startsWith('minio://brands/')) {
      return buildStorageUrl(`/brands/${logoUrl.replace('minio://brands/', '')}`);
    }
    if (logoUrl.startsWith('minio://')) {
      return buildStorageUrl(`/${logoUrl.replace('minio://', '')}`);
    }
    if (logoUrl.startsWith('http://') || logoUrl.startsWith('https://')) {
      return logoUrl;
    }
    if (!logoUrl.startsWith('/')) {
      return buildStorageUrl(`/brands/${logoUrl}`);
    }
    return logoUrl;
  }
  if (brandName) {
    const key = brandName.toLowerCase().trim();
    if (MINIO_BRAND_LOGOS[key]) {
      return buildStorageUrl(MINIO_BRAND_LOGOS[key]);
    }
  }
  return undefined;
};
