import React from 'react';
import { ProductVariant } from '../../types/product';
import { formatVND } from '../common/PriceDisplay';
import { resolveColorHex } from '../../utils/colorUtils';
import { Check } from 'lucide-react';

interface VariantSelectorProps {
  variants: ProductVariant[];
  selectedVariant: ProductVariant;
  onSelectVariant: (variant: ProductVariant) => void;
}

export const VariantSelector: React.FC<VariantSelectorProps> = ({
  variants,
  selectedVariant,
  onSelectVariant,
}) => {
  const isVariantActive = (v: ProductVariant) => {
    return v.isActive !== false && (v as any).status !== 'INACTIVE' && (v as any).status !== 'DISCONTINUED';
  };

  const getVariantAvailableQty = (v: ProductVariant) => {
    if (v.availableQty !== undefined && v.availableQty !== null) {
      return v.availableQty;
    }
    const onHand = v.onHandQty ?? 0;
    const reserved = v.reservedQty ?? 0;
    return Math.max(0, onHand - reserved);
  };

  const isVariantInStock = (v: ProductVariant) => isVariantActive(v) && getVariantAvailableQty(v) > 0;

  // 1. Tất cả giá trị duy nhất từ toàn bộ các SKU của sản phẩm
  const uniqueRams = Array.from(
    new Set(variants.map((v) => v.ramGb || 0).filter((r) => r > 0))
  ).sort((a, b) => a - b);
  const hasRamVariants = uniqueRams.length > 0;

  const uniqueRoms = Array.from(
    new Set(variants.map((v) => v.romGb || 0).filter((r) => r > 0))
  ).sort((a, b) => a - b);
  const hasStorageVariants = uniqueRoms.length > 0;

  const uniqueColors = Array.from(
    new Set(variants.map((v) => (v.color || v.variantName || 'Mặc định').trim()))
  );

  const pickBestVariant = (pool: ProductVariant[]) => {
    if (!pool.length) return undefined;
    // Ưu tiên 1: Khớp các thông số còn lại và còn hàng
    const exactMatch = pool.find(
      (v) =>
        (!hasRamVariants || (v.ramGb || 0) === (selectedVariant.ramGb || 0)) &&
        (!hasStorageVariants || (v.romGb || 0) === (selectedVariant.romGb || 0)) &&
        (v.color || v.variantName || 'Mặc định').trim() ===
          (selectedVariant.color || selectedVariant.variantName || 'Mặc định').trim() &&
        isVariantInStock(v)
    );
    if (exactMatch) return exactMatch;

    // Ưu tiên 2: Còn hàng và giữ được màu hiện tại
    const sameColorInStock = pool.find(
      (v) =>
        (v.color || v.variantName || 'Mặc định').trim() ===
          (selectedVariant.color || selectedVariant.variantName || 'Mặc định').trim() &&
        isVariantInStock(v)
    );
    if (sameColorInStock) return sameColorInStock;

    // Ưu tiên 3: Bất kỳ biến thể nào còn hàng trong nhóm
    const anyInStock = pool.find((v) => isVariantInStock(v));
    if (anyInStock) return anyInStock;

    // Ưu tiên 4: Biến thể đang hoạt động (dù hết hàng)
    const anyActive = pool.find((v) => isVariantActive(v));
    return anyActive || pool[0];
  };

  const handleRamChange = (ram: number) => {
    const ramPool = variants.filter((v) => (v.ramGb || 0) === ram);
    if (!ramPool.length) return;
    // Ưu tiên giữ ROM hiện tại nếu có hàng
    const sameRomPool = hasStorageVariants
      ? ramPool.filter((v) => (v.romGb || 0) === (selectedVariant.romGb || 0) && isVariantInStock(v))
      : [];
    const chosen = pickBestVariant(sameRomPool.length > 0 ? sameRomPool : ramPool);
    if (chosen) onSelectVariant(chosen);
  };

  const handleRomChange = (rom: number) => {
    const romPool = variants.filter((v) => (v.romGb || 0) === rom);
    if (!romPool.length) return;
    // Ưu tiên giữ RAM hiện tại nếu có hàng
    const sameRamPool = hasRamVariants
      ? romPool.filter((v) => (v.ramGb || 0) === (selectedVariant.ramGb || 0) && isVariantInStock(v))
      : [];
    const chosen = pickBestVariant(sameRamPool.length > 0 ? sameRamPool : romPool);
    if (chosen) onSelectVariant(chosen);
  };

  const handleColorChange = (colorName: string) => {
    const colorPool = variants.filter(
      (v) => (v.color || v.variantName || 'Mặc định').trim() === colorName
    );
    if (!colorPool.length) return;
    // Ưu tiên đúng RAM + ROM đang chọn nếu còn hàng, nếu không sẽ tự chọn cấu hình còn hàng của màu đó
    const sameSpecInStock = colorPool.filter(
      (v) =>
        (!hasRamVariants || (v.ramGb || 0) === (selectedVariant.ramGb || 0)) &&
        (!hasStorageVariants || (v.romGb || 0) === (selectedVariant.romGb || 0)) &&
        isVariantInStock(v)
    );
    const chosen = pickBestVariant(sameSpecInStock.length > 0 ? sameSpecInStock : colorPool);
    if (chosen) onSelectVariant(chosen);
  };

  let stepIndex = 1;
  const ramStep = hasRamVariants ? stepIndex++ : 0;
  const romStep = hasStorageVariants ? stepIndex++ : 0;
  const colorStep = stepIndex;

  const selectedColorName = (selectedVariant.color || selectedVariant.variantName || 'Mặc định').trim();

  return (
    <div className="space-y-5">
      {/* 1. Lựa chọn RAM (hiển thị toàn bộ RAM có trong các SKU) */}
      {hasRamVariants && (
        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-bold text-ink-deep uppercase">{ramStep}. Chọn dung lượng RAM:</span>
            {!hasStorageVariants && (
              <span className="text-steel font-mono text-[11px]">SKU: {selectedVariant.sku}</span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {uniqueRams.map((ram) => {
              const ramVariants = variants.filter((v) => (v.ramGb || 0) === ram);
              const anyInStock = ramVariants.some((v) => isVariantInStock(v));

              // Kiểm tra còn hàng với ROM & Màu đang chọn
              const matchingCurrentSpec = ramVariants.filter(
                (v) =>
                  (!hasStorageVariants || (v.romGb || 0) === (selectedVariant.romGb || 0)) &&
                  (v.color || v.variantName || 'Mặc định').trim() === selectedColorName
              );
              const exactInStock = matchingCurrentSpec.some((v) => isVariantInStock(v));
              const matchCurrentRomInStock = ramVariants.some(
                (v) =>
                  (!hasStorageVariants || (v.romGb || 0) === (selectedVariant.romGb || 0)) &&
                  isVariantInStock(v)
              );

              const vSample = pickBestVariant(
                matchingCurrentSpec.length > 0 ? matchingCurrentSpec : ramVariants
              );
              const isSelected = (selectedVariant.ramGb || 0) === ram;
              const isUnavailableForCurrent = !exactInStock && !matchCurrentRomInStock;

              return (
                <button
                  key={ram}
                  type="button"
                  disabled={!anyInStock}
                  onClick={() => handleRamChange(ram)}
                  className={`p-3 rounded-lg text-left transition-all relative ${
                    !anyInStock
                      ? 'border border-hairline bg-surface-soft opacity-40 cursor-not-allowed'
                      : isSelected
                      ? 'border-2 border-primary bg-canvas text-ink-deep'
                      : isUnavailableForCurrent
                      ? 'border border-dashed border-hairline bg-surface-soft/50 hover:border-slate text-steel'
                      : 'border border-hairline bg-canvas hover:border-slate text-ink'
                  }`}
                >
                  {isSelected && (
                    <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-primary text-on-primary flex items-center justify-center">
                      <Check size={10} strokeWidth={3} />
                    </div>
                  )}
                  <div className="font-bold text-xs">{ram} GB RAM</div>
                  <div className="flex items-baseline gap-1.5 flex-wrap mt-0.5">
                    <span className="text-xs font-bold text-ink-deep tabular-nums">
                      {vSample ? formatVND(vSample.salePrice || vSample.listPrice || 0) : ''}
                    </span>
                  </div>
                  {!anyInStock ? (
                    <div className="text-[10px] text-critical font-semibold mt-0.5">Hết hàng</div>
                  ) : isUnavailableForCurrent ? (
                    <div className="text-[10px] text-steel font-medium mt-0.5">Khác cấu hình</div>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Lựa chọn Bộ nhớ trong ROM (hiển thị toàn bộ ROM có trong các SKU) */}
      {hasStorageVariants && (
        <div>
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-bold text-ink-deep uppercase">{romStep}. Chọn bộ nhớ trong (ROM):</span>
            <span className="text-steel font-mono text-[11px]">SKU: {selectedVariant.sku}</span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {uniqueRoms.map((rom) => {
              const romVariants = variants.filter((v) => (v.romGb || 0) === rom);
              const anyInStock = romVariants.some((v) => isVariantInStock(v));

              // Kiểm tra còn hàng khi kết hợp với RAM đang chọn
              const romForCurrentRam = hasRamVariants
                ? romVariants.filter((v) => (v.ramGb || 0) === (selectedVariant.ramGb || 0))
                : romVariants;
              const inStockForCurrentRam = romForCurrentRam.some((v) => isVariantInStock(v));

              const vSample = pickBestVariant(
                romForCurrentRam.length > 0 ? romForCurrentRam : romVariants
              );
              const isSelected = (selectedVariant.romGb || 0) === rom;

              return (
                <button
                  key={rom}
                  type="button"
                  disabled={!anyInStock}
                  onClick={() => handleRomChange(rom)}
                  className={`p-3 rounded-lg text-left transition-all relative ${
                    !anyInStock
                      ? 'border border-hairline bg-surface-soft opacity-40 cursor-not-allowed'
                      : isSelected
                      ? 'border-2 border-primary bg-canvas text-ink-deep'
                      : !inStockForCurrentRam
                      ? 'border border-dashed border-hairline bg-surface-soft/50 hover:border-slate text-steel'
                      : 'border border-hairline bg-canvas hover:border-slate text-ink'
                  }`}
                >
                  {isSelected && (
                    <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-primary text-on-primary flex items-center justify-center">
                      <Check size={10} strokeWidth={3} />
                    </div>
                  )}
                  <div className="font-bold text-xs">
                    {rom <= 0 ? 'Tiêu chuẩn' : rom >= 1024 ? '1 TB' : `${rom} GB`}
                  </div>
                  <div className="flex items-baseline gap-1.5 flex-wrap mt-0.5">
                    <span className="text-xs font-bold text-ink-deep tabular-nums">
                      {vSample ? formatVND(vSample.salePrice || vSample.listPrice || 0) : ''}
                    </span>
                    {vSample && vSample.listPrice && vSample.listPrice > (vSample.salePrice || 0) && (
                      <span className="text-[10px] text-steel line-through tabular-nums">
                        {formatVND(vSample.listPrice)}
                      </span>
                    )}
                  </div>
                  {!anyInStock ? (
                    <div className="text-[10px] text-critical font-semibold mt-0.5">Hết hàng</div>
                  ) : !inStockForCurrentRam ? (
                    <div className="text-[10px] text-steel font-medium mt-0.5">Không có bản {selectedVariant.ramGb}GB</div>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Lựa chọn Màu sắc (hiển thị toàn bộ màu sắc có trong các SKU) */}
      <div>
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-bold text-ink uppercase">
            {hasRamVariants || hasStorageVariants
              ? `${colorStep}. Chọn màu sắc:`
              : 'Chọn màu sắc / phiên bản:'}
          </span>
          <div className="flex items-center gap-2">
            {!hasStorageVariants && !hasRamVariants && (
              <span className="text-steel font-mono text-[11px]">SKU: {selectedVariant.sku}</span>
            )}
            <span className="text-ink-deep font-semibold">{selectedVariant.variantName || selectedVariant.color}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {uniqueColors.map((colorName) => {
            const colorPool = variants.filter(
              (v) => (v.color || v.variantName || 'Mặc định').trim() === colorName
            );
            const exactSpecVariants = colorPool.filter(
              (v) =>
                (!hasRamVariants || (v.ramGb || 0) === (selectedVariant.ramGb || 0)) &&
                (!hasStorageVariants || (v.romGb || 0) === (selectedVariant.romGb || 0))
            );

            const exactVariant = exactSpecVariants[0];
            const anyActiveForColor = colorPool.some((v) => isVariantActive(v));
            const anyInStockForColor = colorPool.some((v) => isVariantInStock(v));
            const exactInStock = exactSpecVariants.some((v) => isVariantInStock(v));

            const displayVariant = exactVariant || pickBestVariant(colorPool) || colorPool[0];
            const isSelected = selectedColorName === colorName;
            const isDiscontinued = !anyActiveForColor;
            const isExactOutOfStock = Boolean(exactVariant) && !exactInStock;
            const isMissingExactSpec = !exactVariant && anyInStockForColor;

            const currentSale = displayVariant.salePrice > 0 ? displayVariant.salePrice : displayVariant.listPrice || 0;
            const hasDiscount = displayVariant.listPrice && displayVariant.listPrice > currentSale;
            const dotColor = displayVariant.colorHex || resolveColorHex(colorName);

            return (
              <button
                key={colorName}
                type="button"
                disabled={isDiscontinued || !anyInStockForColor}
                onClick={() => handleColorChange(colorName)}
                className={`p-3 rounded-lg text-left flex items-center gap-2.5 transition-all relative ${
                  isDiscontinued
                    ? 'border border-rose-200 bg-surface-soft opacity-60 cursor-not-allowed text-steel'
                    : !anyInStockForColor
                    ? 'border border-dashed border-hairline bg-surface-soft opacity-50 cursor-not-allowed text-steel'
                    : isSelected
                    ? isExactOutOfStock
                      ? 'border-2 border-amber-500 bg-amber-50/20 text-ink-deep'
                      : 'border-2 border-primary bg-canvas text-ink-deep'
                    : isExactOutOfStock || isMissingExactSpec
                    ? 'border border-dashed border-hairline bg-surface-soft/60 hover:border-slate text-steel'
                    : 'border border-hairline bg-canvas hover:border-slate text-ink'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full border flex-shrink-0 ${
                    isSelected ? 'ring-2 ring-primary ring-offset-1 ring-offset-canvas border-transparent' : 'border-hairline'
                  }`}
                  style={{ backgroundColor: dotColor }}
                />
                <div className="truncate flex-1">
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="font-bold text-xs truncate" title={colorName}>
                      {colorName}
                    </span>
                    {isDiscontinued ? (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 shrink-0">
                        Ngừng bán
                      </span>
                    ) : !anyInStockForColor || isExactOutOfStock ? (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-700 shrink-0">
                        Hết hàng
                      </span>
                    ) : isMissingExactSpec ? (
                      <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-surface-soft text-steel border border-hairline-soft shrink-0">
                        Bản khác
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        isDiscontinued ? 'text-steel line-through' : 'text-ink-deep'
                      }`}
                    >
                      {formatVND(currentSale)}
                    </span>
                    {hasDiscount && !isDiscontinued && (
                      <span className="text-[10px] text-steel line-through tabular-nums">
                        {formatVND(displayVariant.listPrice)}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
