import React, { useState } from 'react';

interface IntroCurtainProps {
  onStart: () => void;
}

export const IntroCurtain: React.FC<IntroCurtainProps> = ({ onStart }) => {
  const [isOpening, setIsOpening] = useState(false);

  const handleOpen = () => {
    if (isOpening) return;
    setIsOpening(true);
    onStart();
  };

  return (
    <div
      className={`invitation fixed inset-0 z-50 flex items-center justify-center p-6 transition-all duration-1000 ${
        isOpening
          ? 'opacity-0 scale-110 pointer-events-none'
          : 'opacity-100 scale-100 pointer-events-auto'
      }`}
    >
      {/* Translucent dark emerald backdrop allowing glimmering 3D stardust behind */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/85 via-[#03170e]/80 to-black/90 backdrop-blur-md"></div>

      {/* Black & Gold Luxury Invitation Card */}
      <div
        onClick={handleOpen}
        className="relative z-10 max-w-md w-full cursor-pointer group"
      >
        {/* Outer Ambient Gold Halo */}
        <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-[#D4AF37]/30 via-[#FFF8DC]/40 to-[#D4AF37]/30 blur-xl opacity-70 group-hover:opacity-100 transition-opacity duration-500"></div>

        <div className="relative bg-gradient-to-b from-[#071911] via-[#04100a] to-[#020805] border border-[#D4AF37]/60 rounded-2xl p-8 md:p-10 text-center shadow-[0_25px_80px_rgba(0,0,0,0.95)] overflow-hidden">
          {/* Inner Filigree Frame */}
          <div className="absolute inset-3 border border-[#D4AF37]/25 rounded-xl pointer-events-none"></div>

          {/* Corner Stars */}
          <span className="absolute top-4 left-5 text-[#D4AF37]/60 text-xs">✦</span>
          <span className="absolute top-4 right-5 text-[#D4AF37]/60 text-xs">✦</span>
          <span className="absolute bottom-4 left-5 text-[#D4AF37]/60 text-xs">✦</span>
          <span className="absolute bottom-4 right-5 text-[#D4AF37]/60 text-xs">✦</span>

          <div className="text-xs tracking-[0.35em] text-[#D4AF37]/80 uppercase font-serif mb-3">
            Winter Memory Collection
          </div>

          <h1 className="text-3xl md:text-4xl font-serif font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#D4AF37] via-[#FFF8DC] to-[#D4AF37] tracking-wider">
            Merry Christmas
          </h1>

          <div className="w-24 h-px mx-auto bg-gradient-to-r from-transparent via-[#D4AF37]/60 to-transparent mt-4"></div>

          {/* Crimson & Gold Wax Seal Button */}
          <div className="mt-8 mb-2 flex flex-col items-center">
            <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-[#9e1414] via-[#750909] to-[#4a0303] shadow-[0_8px_28px_rgba(139,0,0,0.65),inset_0_2px_6px_rgba(255,220,180,0.35)] border-2 border-[#D4AF37]/80 flex items-center justify-center transform group-hover:scale-110 group-active:scale-95 transition-all duration-300">
              <div className="w-16 h-16 rounded-full border border-[#D4AF37]/50 flex flex-col items-center justify-center">
                <span className="text-2xl drop-shadow">🎄</span>
              </div>
              {/* Ping Ring */}
              <span className="absolute inset-0 rounded-full border border-[#FFD700]/50 animate-ping opacity-40"></span>
            </div>

            <div className="mt-5 text-sm font-serif tracking-[0.2em] text-[#FFD700] group-hover:text-white transition-colors flex items-center gap-2">
              <span>✨</span>
              <span>点击火漆印 · 点亮圣诞树</span>
              <span>✨</span>
            </div>
            <div className="mt-1.5 text-[11px] text-[#F5E6BF]/50 font-serif">
              （建议开启声音，伴随八音盒旋律观赏）
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
