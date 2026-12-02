import React, { useState } from 'react';
import { Image, Trash2, ArrowUp, ArrowDown, Star, Loader2, AlertCircle, UploadCloud } from 'lucide-react';
import { storageService } from '../../services/storageService';
import { useToastStore } from '../../stores/toastStore';

interface ProductImagesManagerProps {
  gallery: string[];
  thumbnail: string;
  onChangeGallery: (updatedGallery: string[]) => void;
  onChangeThumbnail: (primaryUrl: string) => void;
  productId?: number;
  onImageUploaded?: (meta: { imageUrl: string; uploadId: string; objectKey: string }) => void;
}

export const ProductImagesManager: React.FC<ProductImagesManagerProps> = ({
  gallery,
  thumbnail,
  onChangeGallery,
  onChangeThumbnail,
  onImageUploaded,
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Upload file trực tiếp lên MinIO thông qua Presigned URL (chưa gắn productId để tránh mutate DB trước khi bấm Lưu)
  const uploadToMinio = async (
    file: File | Blob,
    rawFileName: string
  ): Promise<{ imageUrl: string; uploadId: string; objectKey: string }> => {
    return storageService.uploadImageFile({
      storageType: 'PRODUCTS',
      file,
      fileName: rawFileName,
      isPrimary: gallery.length === 0,
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isValidImage = file.type
      ? file.type.trim().toLowerCase().startsWith('image/')
      : /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name);

    if (!isValidImage) {
      useToastStore.getState().showToast('Vui lòng chọn file hình ảnh hợp lệ (PNG, JPG, WEBP, JPEG, SVG)!', 'warning');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      useToastStore.getState().showToast('Kích thước ảnh tối đa cho phép là 10MB!', 'warning');
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    try {
      const uploaded = await uploadToMinio(file, file.name);
      onImageUploaded?.(uploaded);
      const updated = [...gallery, uploaded.imageUrl];
      onChangeGallery(updated);
      if (!thumbnail) {
        onChangeThumbnail(uploaded.imageUrl);
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Tải ảnh lên MinIO thất bại!';
      setUploadError(msg);
      useToastStore.getState().showToast(`LỖI TẢI ẢNH: ${msg}`, 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = (index: number) => {
    const removedUrl = gallery[index];
    const updated = gallery.filter((_, idx) => idx !== index);
    onChangeGallery(updated);
    if (thumbnail === removedUrl) {
      onChangeThumbnail(updated[0] || '');
    }
  };

  const handleSetPrimary = (url: string) => {
    onChangeThumbnail(url);
    const reordered = [url, ...gallery.filter((item) => item !== url)];
    onChangeGallery(reordered);
  };

  const handleMove = (index: number, direction: 'UP' | 'DOWN') => {
    const updated = [...gallery];
    if (direction === 'UP' && index > 0) {
      const temp = updated[index];
      updated[index] = updated[index - 1];
      updated[index - 1] = temp;
    } else if (direction === 'DOWN' && index < updated.length - 1) {
      const temp = updated[index];
      updated[index] = updated[index + 1];
      updated[index + 1] = temp;
    }
    onChangeGallery(updated);
  };

  return (
    <div className="space-y-4 border border-hairline-soft rounded-xl p-4 bg-surface-soft/30 text-xs">
      <div className="flex items-center justify-between pb-2 border-b border-hairline-soft">
        <div className="flex items-center gap-2">
          <Image size={16} className="text-primary" />
          <h4 className="font-semibold text-ink-deep text-xs">
            Thư viện ảnh sản phẩm
          </h4>
        </div>
        <span className="text-[11px] text-steel">Tổng: {gallery.length} ảnh</span>
      </div>

      {/* Tải ảnh từ thiết bị */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-steel">
          Chọn tệp hình ảnh từ máy tính để tải lên máy chủ lưu trữ (PNG, JPG, WEBP, GIF, SVG - tối đa 10MB).
        </span>
        <label className={`px-3.5 py-2 bg-canvas hover:bg-surface-soft border border-hairline rounded-lg text-ink font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition ${
          isUploading ? 'opacity-50 pointer-events-none' : ''
        }`}>
          {isUploading ? (
            <Loader2 size={14} className="animate-spin text-primary" />
          ) : (
            <UploadCloud size={14} className="text-primary" />
          )}
          <span>{isUploading ? 'Đang tải ảnh lên...' : 'Tải ảnh từ thiết bị'}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            onChange={handleFileUpload}
            disabled={isUploading}
            className="hidden"
          />
        </label>
      </div>

      {uploadError && (
        <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg flex items-center gap-2 text-xs">
          <AlertCircle size={14} className="flex-shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Lưới hình ảnh */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        {gallery.map((url, idx) => {
          const isPrimary = url === thumbnail;

          return (
            <div
              key={`${url}-${idx}`}
              className={`relative bg-canvas border rounded-xl p-2 space-y-2 group transition-all ${
                isPrimary ? 'border-2 border-primary' : 'border-hairline-soft'
              }`}
            >
              <div className="h-28 w-full rounded-lg overflow-hidden bg-surface-soft flex items-center justify-center border border-hairline-soft/50">
                <img
                  src={url}
                  alt={`Sản phẩm ${idx + 1}`}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-contain p-1"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'https://placehold.co/150x150/f1f4f7/5d6c7b?text=Anh+SP';
                  }}
                />
              </div>

              {/* Badges & Actions */}
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => handleSetPrimary(url)}
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 transition ${
                    isPrimary
                      ? 'bg-primary text-canvas'
                      : 'bg-surface-soft text-charcoal hover:bg-hairline-soft'
                  }`}
                  title={isPrimary ? 'Ảnh đại diện chính' : 'Đặt làm ảnh đại diện'}
                >
                  <Star size={10} className={isPrimary ? 'fill-canvas' : ''} />
                  <span>{isPrimary ? 'Ảnh chính' : 'Đặt làm chính'}</span>
                </button>

                <div className="flex items-center gap-1">
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 'UP')}
                      className="p-1 text-steel hover:text-ink rounded hover:bg-surface-soft"
                      title="Chuyển lên trước"
                    >
                      <ArrowUp size={12} />
                    </button>
                  )}
                  {idx < gallery.length - 1 && (
                    <button
                      type="button"
                      onClick={() => handleMove(idx, 'DOWN')}
                      className="p-1 text-steel hover:text-ink rounded hover:bg-surface-soft"
                      title="Chuyển xuống sau"
                    >
                      <ArrowDown size={12} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(idx)}
                    className="p-1 text-steel hover:text-critical rounded hover:bg-surface-soft"
                    title="Xóa ảnh"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
