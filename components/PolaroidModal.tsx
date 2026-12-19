import React, { useEffect, useState } from 'react';
import { PhotoItem } from '../types';

interface PolaroidModalProps {
  photos: PhotoItem[];
  currentIndex: number;
  isGestureOnly?: boolean;
  onClose?: () => void;
  onNavigate?: (newIndex: number) => void;
  onFlipSound?: () => void;
}

export const PolaroidModal: React.FC<PolaroidModalProps> = ({
  photos,
  currentIndex,
  isGestureOnly = false,
  onClose,
  onNavigate,
  onFlipSound,
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [fullLoaded, setFullLoaded] = useState(false);

  const photo = photos[currentIndex];
  const hasBackNote = Boolean(photo?.backNote?.trim());

  // Reset flip & progressive loading state when switching photo
  useEffect(() => {
    setIsFlipped(false);
    setFullLoaded(false);
  }, [currentIndex]);

  // Keyboard navigation (Left / Right / Space to flip / Esc to close)
  useEffect(() => {
    if (isGestureOnly) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose?.();
      } else if (e.key === 'ArrowLeft' && photos.length > 1) {
        onNavigate?.((currentIndex - 1 + photos.length) % photos.length);
      } else if (e.key === 'ArrowRight' && photos.length > 1) {
        onNavigate?.((currentIndex + 1) % photos.length);
      } else if ((e.key === ' ' || e.key === 'Enter') && hasBackNote) {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
        onFlipSound?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isGestureOnly, currentIndex, photos.length, hasBackNote, onClose, onNavigate, onFlipSound]);

  if (!photo) return null;

  const handleToggleFlip = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isGestureOnly || !hasBackNote) return;
    setIsFlipped((prev) => !prev);
    onFlipSound?.();
  };

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    onNavigate?.((currentIndex - 1 + photos.length) % photos.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    onNavigate?.((currentIndex + 1) % photos.length);
  };

  return (
    <div
      className={`photo-viewer fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in ${
        isGestureOnly ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
      onClick={!isGestureOnly ? onClose : undefined}
    >
      {/* Frosted luxury dark backdrop */}
      <div className="absolute inset-0 bg-black/75 backdrop-blur-md"></div>

      {/* Top Right Close Button */}
      {!isGestureOnly && (
        <div
          className="absolute top-6 right-6 z-50"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={onClose}
            className="w-11 h-11 rounded-full bg-black/65 hover:bg-[#D4AF37] border border-[#D4AF37] text-[#D4AF37] hover:text-black transition-all duration-300 flex items-center justify-center text-lg shadow-lg"
            aria-label="关闭照片"
          >
            ✕
          </button>
        </div>
      )}

      {/* Left Navigation Arrow */}
      {!isGestureOnly && photos.length > 1 && (
        <button
          onClick={handlePrev}
          className="absolute left-3 md:left-10 z-50 w-11 h-11 md:w-12 md:h-12 rounded-full bg-black/60 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/60 text-[#F5E6BF] flex items-center justify-center transition-all hover:scale-110 shadow-xl text-2xl leading-none"
          aria-label="上一张"
        >
          ‹
        </button>
      )}

      {/* Right Navigation Arrow */}
      {!isGestureOnly && photos.length > 1 && (
        <button
          onClick={handleNext}
          className="absolute right-3 md:right-10 z-50 w-11 h-11 md:w-12 md:h-12 rounded-full bg-black/60 hover:bg-[#D4AF37]/30 border border-[#D4AF37]/60 text-[#F5E6BF] flex items-center justify-center transition-all hover:scale-110 shadow-xl text-2xl leading-none"
          aria-label="下一张"
        >
          ›
        </button>
      )}

      {/* 3D Flip Polaroid Card Container */}
      <div
        className="relative z-40 perspective-1200 animate-scale-in w-full max-w-[460px]"
        onClick={handleToggleFlip}
      >
        <div
          className={`relative w-full transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] preserve-3d ${
            !isGestureOnly && hasBackNote ? 'cursor-pointer' : ''
          } ${isFlipped ? 'rotate-y-180' : ''}`}
        >
          {/* ================= FRONT OF POLAROID ================= */}
          <div className="relative bg-[#fcfaf4] p-4 pb-6 md:p-5 md:pb-7 rounded-[4px] shadow-[0_30px_70px_rgba(0,0,0,0.8)] border border-[#e8e2d2] backface-hidden">
            {/* Luxury Gold Clip at Top */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-5 bg-gradient-to-b from-[#FFE699] via-[#D4AF37] to-[#9E7B16] rounded-sm shadow-md border border-[#FFF8DC]/60 flex items-center justify-center">
              <div className="w-8 h-0.5 bg-white/40 rounded-full"></div>
            </div>

            {/* Inner Photo Window - Adaptive Aspect Ratio without Cropping */}
            <div className="photo-window relative w-full bg-[#141414] rounded-[2px] overflow-hidden flex items-center justify-center min-h-[260px] max-h-[56vh] shadow-inner">
              {photo.thumbUrl && !fullLoaded && (
                <img
                  src={photo.thumbUrl}
                  alt={photo.caption}
                  className="w-full max-h-[56vh] object-contain filter blur-[2px] scale-[1.01]"
                />
              )}

              <img
                src={photo.url}
                alt={photo.caption}
                onLoad={() => setFullLoaded(true)}
                className={`w-full max-h-[56vh] object-contain transition-opacity duration-300 ${
                  fullLoaded || !photo.thumbUrl ? 'opacity-100' : 'opacity-0 absolute inset-0 m-auto'
                }`}
              />

              {/* Index Badge */}
              <div className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-sm border border-[#D4AF37]/40 text-[#F5E6BF] text-[11px] font-serif">
                {String(currentIndex + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}
              </div>
            </div>

            {/* Handwritten Caption & Date Footer */}
            <div className="photo-footer mt-4 md:mt-5 px-2 text-center">
              <p className="font-handwriting text-2xl md:text-[28px] text-[#2a231d] leading-snug tracking-wide break-words">
                {photo.caption}
              </p>

              {(photo.date || (!isGestureOnly && hasBackNote) || isGestureOnly) && (
                <div className="mt-2.5 flex items-center justify-between text-xs text-[#8c7332] font-serif border-t border-[#e6dec8] pt-2">
                  <span>{photo.date || ''}</span>
                  {!isGestureOnly && hasBackNote ? (
                    <span className="flex items-center gap-1 text-[#9b7b24] hover:text-[#6e5514] transition-colors">
                      <span>↻</span>
                      <span>点击翻面看背面手记</span>
                    </span>
                  ) : isGestureOnly ? (
                    <span>双手感应预览中</span>
                  ) : (
                    <span>Merry Christmas</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ================= BACK OF POLAROID (SECRET NOTE) ================= */}
          {hasBackNote && (
            <div className="absolute inset-0 bg-gradient-to-br from-[#fdfbf4] via-[#f9f3e3] to-[#f2e8cf] p-6 md:p-8 rounded-[4px] shadow-[0_30px_70px_rgba(0,0,0,0.85)] border border-[#dfd3b6] backface-hidden rotate-y-180 flex flex-col justify-between overflow-hidden">
              {/* Subtle Vintage Postmark Stamp */}
              <div className="flex items-start justify-between border-b border-[#d4af37]/30 pb-3">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.25em] text-[#9c7c28] font-serif">
                    Christmas Postcard
                  </div>
                  <div className="text-sm text-[#5c4b23] font-serif mt-0.5">
                    {photo.date || `NO. ${String(currentIndex + 1).padStart(2, '0')}`}
                  </div>
                </div>

                {/* Decorative Wax/Post Stamp */}
                <div className="w-12 h-14 rounded-sm border-2 border-dashed border-[#8B0000]/45 bg-[#8B0000]/5 flex flex-col items-center justify-center text-[#8B0000] rotate-3">
                  <span className="text-lg">🎄</span>
                  <span className="text-[9px] font-serif tracking-tighter">DEC · 25</span>
                </div>
              </div>

              {/* Handwritten Back Note on Ruled Lines */}
              <div
                className="my-4 flex-1 overflow-y-auto custom-scrollbar pr-1 flex items-center"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(transparent, transparent 31px, rgba(180, 155, 100, 0.22) 32px)',
                }}
              >
                <p className="w-full font-handwriting text-xl md:text-2xl text-[#33291f] leading-[32px] whitespace-pre-line text-left">
                  {photo.backNote}
                </p>
              </div>

              {/* Bottom Signature & Flip-back Hint */}
              <div className="pt-3 border-t border-[#d4af37]/30 flex items-center justify-between text-xs font-serif text-[#8c7332]">
                <span className="italic truncate max-w-[60%]">「{photo.caption}」</span>
                <span className="flex items-center gap-1">
                  <span>↺</span>
                  <span>点击翻回照片正面</span>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
