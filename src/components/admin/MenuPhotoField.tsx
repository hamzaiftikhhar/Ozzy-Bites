'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { AdminApiError, adminApi } from '@/lib/adminApi';

type Props = {
  value: string;
  onChange: (url: string) => void;
  disabled?: boolean;
};

export function MenuPhotoField({ value, onChange, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const onFile = async (file: File | null) => {
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Use JPEG, PNG, or WebP.');
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setError('Max file size is 2.5 MB.');
      return;
    }
    setUploading(true);
    try {
      const { url } = await adminApi.uploadPhoto(file);
      onChange(url);
    } catch (e) {
      setError(e instanceof AdminApiError ? e.message : e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="md:col-span-2 space-y-2">
      <p className="text-xs font-semibold text-stone-700">Photo</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
        <div className="relative flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-stone-300 bg-stone-50 sm:w-36">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-1 text-stone-400">
              <ImagePlus size={22} strokeWidth={1.75} />
              <span className="text-[10px] font-semibold uppercase tracking-wide">No photo</span>
            </div>
          )}
          {value && !disabled && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="absolute right-1.5 top-1.5 rounded-md bg-black/55 p-1 text-white hover:bg-black/75"
              aria-label="Remove photo"
            >
              <X size={12} />
            </button>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50 disabled:opacity-50"
            >
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
              {uploading ? 'Uploading…' : 'Upload photo'}
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={disabled || uploading}
              onChange={(e) => void onFile(e.target.files?.[0] || null)}
            />
          </div>
          <input
            type="url"
            placeholder="Or paste an image URL"
            value={value.startsWith('/uploads/') ? '' : value}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled || uploading || value.startsWith('/uploads/')}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none placeholder:text-stone-400 focus:border-[#E4002B] focus:ring-2 focus:ring-[#E4002B]/15 disabled:bg-stone-50 disabled:text-stone-400"
          />
          <p className="text-[11px] text-stone-500">JPEG, PNG, or WebP · up to 2.5 MB · shown on the menu</p>
          {error && <p className="text-xs font-medium text-rose-700">{error}</p>}
        </div>
      </div>
    </div>
  );
}
