import { ControlIcon } from './ControlIcon';
import React, { useState } from 'react';

interface GiftBoxProps {
  onToggle: (isOpen: boolean) => void;
  isOpen: boolean;
}

export const GiftBox: React.FC<GiftBoxProps> = ({ onToggle, isOpen }) => {
  const [isHovered, setIsHovered] = useState(false);

  const handleClick = () => {
    onToggle(!isOpen);
  };

  return (
      <button
        type="button"
        aria-expanded={isOpen}
        className={`gift-button fixed bottom-7 right-7 z-[35] pointer-events-auto cursor-pointer transition-all duration-300 ${
          isHovered ? '-translate-y-1.5 scale-105' : 'scale-100'
        }`}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={handleClick}
        title={isOpen ? '收起圣诞信件' : '拆开圣诞惊喜信盒'}
      >
        <ControlIcon name="gift" />
        <span className="compact-label">{isOpen ? '收起' : '礼盒'}</span>
        <div className="relative w-16 h-16 flex items-center justify-center">
          <div className="relative w-14 h-14">
            {/* Box body */}
            <div
              className="absolute bottom-0 w-full h-11 bg-gradient-to-br from-red-600 via-red-700 to-red-950 rounded-md shadow-2xl border border-[#FFD700]/40"
              style={{
                boxShadow: '0 6px 24px rgba(220, 38, 38, 0.55), inset 0 -3px 10px rgba(0, 0, 0, 0.35)',
              }}
            >
              {/* Vertical ribbon */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3 h-full bg-gradient-to-r from-[#D4AF37] via-[#FFF3B0] to-[#D4AF37] shadow-md"></div>
              {/* Horizontal ribbon */}
              <div className="absolute top-1/2 left-0 -translate-y-1/2 w-full h-3 bg-gradient-to-b from-[#D4AF37] via-[#FFF3B0] to-[#D4AF37] shadow-md"></div>
              {/* Shine */}
              <div className="absolute inset-0 bg-gradient-to-br from-white/25 via-transparent to-transparent rounded-md pointer-events-none"></div>
            </div>

            {/* Box lid */}
            <div
              className={`absolute w-full h-5 bg-gradient-to-br from-red-500 via-red-600 to-red-800 rounded-md shadow-xl border border-[#FFD700]/40 transition-all duration-700 ease-out ${
                isOpen
                  ? 'bottom-[54px] rotate-[-18deg] translate-x-[-10px]'
                  : 'bottom-[40px]'
              }`}
              style={{
                transformOrigin: 'bottom right',
                boxShadow: '0 3px 15px rgba(220, 38, 38, 0.6)',
              }}
            >
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3 h-full bg-gradient-to-r from-[#D4AF37] via-[#FFF3B0] to-[#D4AF37]"></div>
              {/* Bow */}
              <div className="absolute -top-2.5 left-1/2 -translate-x-1/2">
                <div className="relative w-3 h-3 bg-gradient-to-br from-[#FFF3B0] to-[#D4AF37] rounded-full shadow border border-yellow-200"></div>
                <div
                  className="absolute top-1/2 right-full -translate-y-1/2 translate-x-0.5 w-4 h-3.5 bg-gradient-to-br from-[#FFE484] to-[#B8860B] rounded-full"
                  style={{ clipPath: 'ellipse(50% 50% at 30% 50%)' }}
                ></div>
                <div
                  className="absolute top-1/2 left-full -translate-y-1/2 -translate-x-0.5 w-4 h-3.5 bg-gradient-to-br from-[#FFE484] to-[#B8860B] rounded-full"
                  style={{ clipPath: 'ellipse(50% 50% at 70% 50%)' }}
                ></div>
              </div>
            </div>

            {!isOpen && (
              <>
                <div className="absolute -top-1 -left-1 w-2 h-2 bg-yellow-200 rounded-full animate-ping opacity-75"></div>
                <div className="absolute -top-1.5 -right-0.5 w-1.5 h-1.5 bg-yellow-400 rounded-full animate-pulse"></div>
              </>
            )}

            {isOpen && (
              <div className="absolute inset-0 pointer-events-none">
                {[...Array(6)].map((_, i) => (
                  <div
                    key={i}
                    className="absolute w-1.5 h-1.5 bg-yellow-300 rounded-full animate-float-up opacity-0"
                    style={{
                      left: `${50 + Math.cos((i / 6) * Math.PI * 2) * 55}%`,
                      bottom: '80%',
                      animationDelay: `${i * 0.12}s`,
                      animationDuration: '2s',
                    }}
                  ></div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-1 text-center">
          <span className="text-[11px] font-serif text-[#F5E6BF] bg-black/60 px-2 py-0.5 rounded-full border border-[#D4AF37]/40">
            {isOpen ? '收起信件' : '惊喜礼盒'}
          </span>
        </div>
      </button>
  );
};
