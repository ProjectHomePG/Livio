"use client";

import React, { useState, memo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Star, Heart, ChevronLeft, ChevronRight, Sparkles, GitCompareArrows } from 'lucide-react';
import { usePreferences } from '@/context/PreferencesContext';

const FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=800&q=80',
];

function isOptimizableUrl(url) {
  if (!url) return false;
  return url.includes('.supabase.co/') || url.includes('images.unsplash.com/');
}

function PGCard({ pg, priority = false }) {
  const { formatPrice, showTotalBeforeTax, isFavorite, toggleFavorite, isCompared, toggleCompare } = usePreferences();

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isHeartAnimating, setIsHeartAnimating] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState(() => new Set());

  const images = React.useMemo(() => {
    if (pg.images && pg.images.length > 0) {
      const urls = pg.images.map((img) => img.url).filter(Boolean);
      if (urls.length > 0) return urls;
    }
    return FALLBACK_IMAGES;
  }, [pg.images]);

  const favorited = isFavorite(pg.id);
  const compared = isCompared(pg.id);

  const handleCompareClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleCompare(pg.id);
  };

  const handleFavoriteClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsHeartAnimating(true);
    setTimeout(() => setIsHeartAnimating(false), 300);
    toggleFavorite(pg.id);
  };

  const handlePrevImage = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNextImage = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  const activeRawSrc = images[currentImageIndex] || FALLBACK_IMAGES[0];
  const fallbackSrc = FALLBACK_IMAGES[Math.abs(Number(pg.id) || 0) % FALLBACK_IMAGES.length];
  const activeSrc = failedSrcs.has(activeRawSrc) ? fallbackSrc : activeRawSrc;
  const basePrice = pg.priceTriple || pg.priceDouble || pg.priceSingle || pg.price || 0;
  const hasRealRating = typeof pg.rating === 'number' && pg.rating > 0 && (pg.reviewsCount ?? 0) > 0;
  const isGuestFavourite = hasRealRating && pg.rating >= 4.7;
  const propertyHref = pg.slug ? `/property/${encodeURIComponent(pg.slug)}` : `/pg?id=${pg.id}`;
  const genderLabel =
    pg.genderType === 'MALE' ? 'Boys' : pg.genderType === 'FEMALE' ? 'Girls' : 'Co-living';
  const imageAlt = `${pg.title || 'PG Stay'} - ${genderLabel} PG in ${pg.city || 'India'}`;

  return (
    <article className="group relative flex flex-col cursor-pointer select-none livio-card-lift rounded-2xl">
      <div className="relative aspect-[20/19] w-full rounded-2xl overflow-hidden bg-stone-200/70 dark:bg-slate-800 border border-stone-200/60 dark:border-slate-800 shadow-xs group-hover:shadow-xl group-hover:shadow-stone-900/10 dark:group-hover:shadow-black/40 transition-all duration-300">
        <Link href={propertyHref} className="relative block w-full h-full">
          <Image
            src={activeSrc}
            alt={imageAlt}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
            priority={priority}
            unoptimized={!isOptimizableUrl(activeSrc)}
            onError={() => {
              setFailedSrcs((prev) => {
                if (prev.has(activeRawSrc)) return prev;
                const next = new Set(prev);
                next.add(activeRawSrc);
                return next;
              });
            }}
            className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 via-black/15 to-transparent" />
        </Link>

        <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCompareClick}
            aria-label={compared ? 'Remove from compare' : 'Add to compare'}
            title={compared ? 'Remove from compare' : 'Compare this PG'}
            className={`p-1.5 rounded-full backdrop-blur-md transition-all duration-200 cursor-pointer hover:scale-110 active:scale-95 ${
              compared
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-black/35 text-white hover:bg-black/55'
            }`}
          >
            <GitCompareArrows className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleFavoriteClick}
            aria-label={favorited ? 'Remove from favorites' : 'Add to favorites'}
            className="p-1.5 rounded-full hover:scale-110 active:scale-95 transition-transform cursor-pointer"
          >
            <Heart
              className={`w-6 h-6 transition-all duration-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)] ${
                favorited
                  ? 'fill-[#FF385C] text-[#FF385C]'
                  : 'fill-black/20 text-white hover:text-white/90'
              } ${isHeartAnimating ? 'scale-125' : 'scale-100'}`}
              strokeWidth={1.8}
            />
          </button>
        </div>

        {isGuestFavourite ? (
          <div className="absolute top-3.5 left-3.5 z-10 flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white text-[11px] font-bold shadow-md backdrop-blur">
            <Sparkles className="w-3 h-3 text-amber-500 fill-amber-500" />
            <span>Guest favourite</span>
          </div>
        ) : (
          <div className="absolute top-3.5 left-3.5 z-10 px-2.5 py-1 rounded-full bg-slate-900/70 text-white text-[10px] font-bold tracking-wide backdrop-blur-xs">
            {genderLabel}
          </div>
        )}

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrevImage}
              aria-label="Previous photo"
              className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 shadow-md flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 hover:scale-110 active:scale-95 transition-all duration-200 cursor-pointer z-10"
            >
              <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              onClick={handleNextImage}
              aria-label="Next photo"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 shadow-md flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 hover:scale-110 active:scale-95 transition-all duration-200 cursor-pointer z-10"
            >
              <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
            </button>

            <div className="absolute bottom-3 left-0 right-0 z-10 flex items-center justify-center gap-1.5 pointer-events-none">
              {images.slice(0, 5).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    currentImageIndex % 5 === idx ? 'w-4 bg-white shadow-sm' : 'w-1.5 bg-white/60'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <Link href={propertyHref} className="mt-3 block focus:outline-none">
        <div className="flex items-center justify-between text-sm">
          <h3 className="font-semibold text-slate-900 dark:text-white truncate pr-2 group-hover:text-primary-600 transition-colors">
            {pg.title || `${pg.city || 'India'} Stay`}
          </h3>
          {hasRealRating && (
            <div className="flex items-center gap-1 flex-shrink-0 text-slate-900 dark:text-white font-medium text-xs sm:text-sm">
              <Star className="w-3.5 h-3.5 fill-current text-slate-900 dark:text-white" />
              <span>{pg.rating.toFixed(1)}</span>
            </div>
          )}
        </div>

        <div className="text-sm text-slate-500 dark:text-slate-400 truncate mt-0.5 font-normal">
          {typeof pg.distance === 'number' ? (
            <span className="font-semibold text-primary-600 dark:text-primary-400">
              {pg.distance < 1 ? `${Math.round(pg.distance * 1000)} m` : `${pg.distance.toFixed(1)} km`} away · {pg.city}
            </span>
          ) : pg.address ? (
            `${pg.address}, ${pg.city}`
          ) : (
            `${pg.city || 'India'} · PG Accommodation`
          )}
        </div>

        <div className="text-sm text-slate-500 dark:text-slate-400 truncate mt-0.5 font-normal">
          {pg.sharingType ? `${pg.sharingType} Sharing` : 'Single & Double Sharing'} · {genderLabel}
        </div>

        {basePrice > 0 && (
          <div className="mt-1.5 flex items-baseline gap-1 text-sm">
            <span className="font-extrabold text-slate-900 dark:text-white text-base">
              {formatPrice(basePrice)}
            </span>
            <span className="text-slate-500 dark:text-slate-400 text-xs font-normal">
              {showTotalBeforeTax ? 'total before taxes' : 'month'}
            </span>
          </div>
        )}
      </Link>
    </article>
  );
}

export default memo(PGCard);
