'use client';

import { useState, useCallback } from 'react';
import { useCart, parsePrice } from '@/context/CartContext';

interface BestsellerCardProps {
  id?: number;
  title: string;
  description: string;
  price: string;
  imageSrc: string;
  isVegetarian?: boolean;
  isSpicy?: boolean;
  category?: string;
}

export default function BestsellerCard({
  id = 0,
  title,
  description,
  price,
  imageSrc,
}: BestsellerCardProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const { addItem } = useCart();

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    addItem({
      id: id || Math.abs(title.split('').reduce((a, c) => a + c.charCodeAt(0), 0)),
      name: title,
      price: parsePrice(price),
      image: imageSrc,
    });
  };

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-kfc bg-white shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition hover:shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
      <div className="relative aspect-[4/3] overflow-hidden bg-white">
        {!imageLoaded && !imageError && (
          <div className="absolute inset-0 animate-pulse bg-gray-200" />
        )}
        {imageError ? (
          <div className="flex h-full items-center justify-center text-sm text-gray-400">
            Image unavailable
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc}
            alt={title}
            className={`h-full w-full object-cover ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
            onLoad={() => setImageLoaded(true)}
            onError={() => {
              setImageError(true);
              setImageLoaded(false);
            }}
            loading="lazy"
          />
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <h3 className="font-display text-[18px] font-bold uppercase leading-tight text-your-black md:text-[20px]">
          {title}
        </h3>
        <p className="mt-1 line-clamp-2 flex-1 text-[13px] leading-snug text-[#5F6368]">
          {description}
        </p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="font-display text-lg font-bold text-your-black">
            {price.startsWith('$') ? price : `$${price}`}
          </span>
          <button
            type="button"
            onClick={handleAdd}
            className="rounded-btn bg-your-orange px-3.5 py-2 font-display text-[13px] font-bold uppercase tracking-wide text-white transition hover:bg-your-red-dark"
          >
            + Add to Bucket
          </button>
        </div>
      </div>
    </article>
  );
}
