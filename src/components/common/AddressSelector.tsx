import React, { useState, useMemo, useRef, useEffect } from 'react';
import { ChevronDown, Search, Check, MapPin, AlertCircle } from 'lucide-react';
import vnAddressesRaw from '../../data/vn-addresses.json';

export interface WardOption {
  code: string;
  name: string;
}

export interface ProvinceOption {
  code: string;
  name: string;
  wards: WardOption[];
}

export interface AddressSelectorValue {
  provinceCode: string;
  provinceName: string;
  wardCode: string;
  wardName: string;
  streetDetail: string;
}

const PROVINCES: ProvinceOption[] = vnAddressesRaw as ProvinceOption[];

export function normalizeVietnameseText(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function normalizeStreetDetail(raw: string): string {
  return (raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .join(', ');
}

export function composeTwoTierAddressLine(val: Partial<AddressSelectorValue>): string {
  const detail = normalizeStreetDetail(val.streetDetail || '');
  const parts = [detail, val.wardName?.trim(), val.provinceName?.trim()].filter(Boolean) as string[];
  return parts.join(', ');
}

export function matchProvinceAndWardFromLegacy(
  rawProvince?: string,
  rawWard?: string,
  rawAddressLine?: string
): { provinceCode: string; provinceName: string; wardCode: string; wardName: string; matched: boolean } {
  const targetP = normalizeVietnameseText(rawProvince || '');
  const targetW = normalizeVietnameseText(rawWard || '');

  let matchedProvince: ProvinceOption | undefined;
  if (targetP) {
    matchedProvince =
      PROVINCES.find((p) => normalizeVietnameseText(p.name) === targetP) ||
      PROVINCES.find((p) => normalizeVietnameseText(p.name).includes(targetP));
  }
  if (!matchedProvince && rawAddressLine) {
    const normLine = normalizeVietnameseText(rawAddressLine);
    matchedProvince = PROVINCES.find((p) => normLine.includes(normalizeVietnameseText(p.name)));
  }

  if (!matchedProvince) {
    return { provinceCode: '', provinceName: '', wardCode: '', wardName: '', matched: false };
  }

  let matchedWard: WardOption | undefined;
  if (targetW) {
    matchedWard =
      matchedProvince.wards.find((w) => normalizeVietnameseText(w.name) === targetW) ||
      matchedProvince.wards.find((w) => normalizeVietnameseText(w.name).startsWith(targetW));
  }

  return {
    provinceCode: matchedProvince.code,
    provinceName: matchedProvince.name,
    wardCode: matchedWard?.code || '',
    wardName: matchedWard?.name || '',
    matched: Boolean(matchedProvince && matchedWard),
  };
}

interface SearchableSelectProps {
  id: string;
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  valueCode: string;
  valueName: string;
  options: Array<{ code: string; name: string }>;
  disabled?: boolean;
  required?: boolean;
  onSelect: (option: { code: string; name: string }) => void;
}

const SearchableSelect: React.FC<SearchableSelectProps> = ({
  id,
  label,
  placeholder,
  searchPlaceholder,
  valueCode,
  valueName,
  options,
  disabled = false,
  required = false,
  onSelect,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery('');
      const t = window.setTimeout(() => searchInputRef.current?.focus(), 20);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = normalizeVietnameseText(query);
    if (!q) return options;
    return options.filter((opt) => normalizeVietnameseText(opt.name).includes(q));
  }, [options, query]);

  return (
    <div ref={containerRef} className="relative">
      <label htmlFor={id} className="block text-charcoal font-medium mb-1.5 text-xs">
        {label} {required && <span className="text-critical">*</span>}
      </label>

      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`w-full h-11 rounded-lg border px-3.5 text-left text-sm flex items-center justify-between gap-2 transition-colors ${
          disabled
            ? 'bg-surface-soft border-hairline-soft text-steel cursor-not-allowed opacity-75'
            : open
              ? 'bg-canvas border-2 border-fb-blue text-ink-deep'
              : 'bg-canvas border-hairline text-ink hover:border-steel cursor-pointer'
        }`}
      >
        <span className={`truncate ${valueName ? 'text-ink-deep font-medium' : 'text-stone'}`}>
          {valueName || placeholder}
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-steel transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && !disabled && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-hairline bg-canvas shadow-xl overflow-hidden">
          <div className="p-2 border-b border-hairline-soft bg-surface-soft/60">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-steel pointer-events-none"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setOpen(false);
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (filtered.length === 1) {
                      onSelect(filtered[0]);
                      setOpen(false);
                    }
                  }
                }}
                placeholder={searchPlaceholder}
                className="w-full h-9 pl-8 pr-3 text-xs rounded-lg border border-hairline bg-canvas text-ink focus:border-fb-blue focus:outline-none"
              />
            </div>
          </div>

          <ul
            role="listbox"
            aria-label={label}
            className="max-h-56 overflow-y-auto divide-y divide-hairline-soft/50 py-1"
          >
            {filtered.length === 0 ? (
              <li className="px-3.5 py-3 text-xs text-steel text-center">
                Không tìm thấy kết quả phù hợp
              </li>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.code === valueCode;
                return (
                  <li key={opt.code}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onSelect(opt);
                        setOpen(false);
                      }}
                      className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'bg-primary/10 text-primary font-semibold'
                          : 'text-ink hover:bg-surface-soft'
                      }`}
                    >
                      <span className="truncate">{opt.name}</span>
                      {isSelected && <Check size={14} className="shrink-0 text-primary" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};

export interface AddressSelectorProps {
  idPrefix?: string;
  value: AddressSelectorValue;
  onChange: (next: AddressSelectorValue) => void;
  legacyWarning?: boolean;
}

export const AddressSelector: React.FC<AddressSelectorProps> = ({
  idPrefix = 'addr',
  value,
  onChange,
  legacyWarning = false,
}) => {
  const selectedProvince = useMemo(
    () => PROVINCES.find((p) => p.code === value.provinceCode),
    [value.provinceCode]
  );

  const wardOptions = selectedProvince?.wards || [];

  return (
    <div className="space-y-3">
      {legacyWarning && (!value.provinceCode || !value.wardCode) && (
        <div className="p-2.5 rounded-lg border border-warning/40 bg-warning/10 text-ink-deep text-[11px] flex items-center gap-2">
          <AlertCircle size={14} className="text-attention shrink-0" />
          <span>
            Địa chỉ cũ chưa khớp danh mục 2 cấp mới — vui lòng chọn lại Tỉnh/Thành phố và Xã/Phường.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <SearchableSelect
          id={`${idPrefix}-province`}
          label="Tỉnh / Thành phố"
          placeholder="Chọn Tỉnh / Thành phố"
          searchPlaceholder="Tìm nhanh (VD: ha noi, ho chi minh)..."
          valueCode={value.provinceCode}
          valueName={value.provinceName}
          options={PROVINCES}
          required
          onSelect={(prov) => {
            onChange({
              ...value,
              provinceCode: prov.code,
              provinceName: prov.name,
              wardCode: '',
              wardName: '',
            });
          }}
        />

        <SearchableSelect
          id={`${idPrefix}-ward`}
          label="Xã / Phường"
          placeholder={value.provinceCode ? 'Chọn Xã / Phường' : 'Vui lòng chọn Tỉnh/TP trước'}
          searchPlaceholder="Tìm nhanh Xã / Phường..."
          valueCode={value.wardCode}
          valueName={value.wardName}
          options={wardOptions}
          disabled={!value.provinceCode}
          required
          onSelect={(ward) => {
            onChange({
              ...value,
              wardCode: ward.code,
              wardName: ward.name,
            });
          }}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-street`} className="block text-charcoal font-medium mb-1.5 text-xs">
          Địa chỉ chi tiết (Số nhà, ngõ, tên đường) <span className="text-critical">*</span>
        </label>
        <input
          id={`${idPrefix}-street`}
          type="text"
          required
          placeholder="VD: Số 12 ngõ 45 Đường Nguyễn Trãi"
          value={value.streetDetail}
          onChange={(e) => onChange({ ...value, streetDetail: e.target.value })}
          onBlur={(e) => {
            const cleaned = normalizeStreetDetail(e.target.value);
            if (cleaned !== value.streetDetail) {
              onChange({ ...value, streetDetail: cleaned });
            }
          }}
          className="w-full h-11 bg-canvas border border-hairline rounded-lg px-3.5 text-base sm:text-sm text-ink focus:border-2 focus:border-fb-blue focus:outline-none transition-colors"
        />
      </div>

      {value.provinceName && value.wardName && value.streetDetail.trim() && (
        <div className="px-3 py-2 rounded-lg bg-surface-soft border border-hairline-soft text-[11px] text-steel flex items-start gap-2">
          <MapPin size={13} className="text-primary shrink-0 mt-0.5" />
          <span className="leading-relaxed">
            Địa chỉ hiển thị:{' '}
            <strong className="text-ink-deep font-medium">
              {composeTwoTierAddressLine(value)}
            </strong>
          </span>
        </div>
      )}
    </div>
  );
};
