import React, { useState } from 'react';
import { ControlIcon } from './ControlIcon';
import { TreeMode } from '../types';

interface UIOverlayProps {
  mode: TreeMode;
  onToggleMode: () => void;
  isFireworksActive?: boolean;
  isMusicPlaying: boolean;
  onToggleMusic: () => void;
  isGestureEnabled: boolean;
  onToggleGesture: () => void;
  onOpenWishModal: () => void;
  onTriggerHeartMeteor: () => void;
  wishCount: number;
  children: React.ReactNode;
}

export const UIOverlay: React.FC<UIOverlayProps> = ({
  mode,
  onToggleMode,
  isFireworksActive = false,
  isMusicPlaying,
  onToggleMusic,
  isGestureEnabled,
  onToggleGesture,
  onOpenWishModal,
  onTriggerHeartMeteor,
  wishCount,
  children,
}) => {
  const [isInstructionsOpen, setIsInstructionsOpen] = useState(false);

  return (
    <div className="tree-hud absolute inset-0 pointer-events-none z-30 font-serif">
      <style>{`
        @keyframes shimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        .text-shimmer {
          background: linear-gradient(90deg, #D4AF37 0%, #FFF8DC 50%, #D4AF37 100%);
          background-size: 200% auto;
          background-clip: text;
          -webkit-background-clip: text;
          color: transparent;
          animation: shimmer 3.5s linear infinite;
        }
        .glass-panel {
          background: rgba(5, 16, 11, 0.76);
          backdrop-filter: blur(14px);
          border: 1px solid rgba(212, 175, 55, 0.38);
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.55);
        }
      `}</style>

      {/* ================= TOP CENTER HEADER ================= */}
      <header className="tree-title absolute top-6 left-1/2 -translate-x-1/2 flex flex-col items-center px-4 pointer-events-none">
        <h1 className="text-2xl sm:text-4xl md:text-5xl font-bold tracking-widest text-center whitespace-nowrap drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
          <span className="text-shimmer">
            {isFireworksActive && <span className="title-flare">✨ </span>}Merry Christmas{isFireworksActive && <span className="title-flare"> ✨</span>}
          </span>
        </h1>
        <div className="flex items-center gap-2 mt-1.5">
          <div className="w-10 h-px bg-gradient-to-r from-transparent to-[#D4AF37]/80"></div>
          <span className="text-[11px] md:text-xs tracking-[0.25em] text-[#F5E6BF]/75">
            {mode === TreeMode.FORMED ? '圣诞记忆之树' : '漫天星云拍立得画廊'}
          </span>
          <div className="w-10 h-px bg-gradient-to-l from-transparent to-[#D4AF37]/80"></div>
        </div>
      </header>

      {/* ================= TOP RIGHT ACTION BAR ================= */}
      <div className="tree-toggles fixed top-6 right-6 z-[35] flex items-center gap-2.5 pointer-events-auto">
        {/* Music Box Vinyl Toggle */}
        <button
          onClick={onToggleMusic}
          aria-label={isMusicPlaying ? '暂停圣诞八音盒' : '播放圣诞八音盒'}
          aria-pressed={isMusicPlaying}
          className={`glass-panel h-10 px-3.5 rounded-full flex items-center gap-2 text-xs transition-all hover:scale-105 ${
            isMusicPlaying ? 'border-[#FFD700]/80 text-[#FFD700]' : 'text-[#F5E6BF]/70'
          }`}
          title={isMusicPlaying ? '暂停圣诞八音盒' : '播放圣诞八音盒'}
        >
          <ControlIcon name={isMusicPlaying ? 'music' : 'muted'} />
          <span className={`text-base inline-block ${isMusicPlaying ? 'animate-spin-slow' : 'opacity-60'}`}>
            💿
          </span>
          <span className="hidden sm:inline">{isMusicPlaying ? '八音盒' : '已静音'}</span>
        </button>

        {/* Opt-in Magic Webcam Gesture Toggle */}
        <button
          onClick={onToggleGesture}
          aria-label="魔法手势"
          aria-pressed={isGestureEnabled}
          className={`glass-panel h-10 px-3.5 rounded-full flex items-center gap-2 text-xs transition-all hover:scale-105 ${
            isGestureEnabled
              ? 'bg-[#D4AF37]/25 border-[#FFD700] text-[#FFD700] shadow-[0_0_18px_rgba(212,175,55,0.4)]'
              : 'text-[#F5E6BF]/85 hover:border-[#D4AF37]'
          }`}
          title="开启/关闭摄像头魔法手势控制"
        >
          <ControlIcon name="hand" />
          <span>🖐️</span>
          <span className="hidden sm:inline">{isGestureEnabled ? '手势已开' : '魔法手势'}</span>
        </button>
      </div>

      <div className="tree-tools" role="group" aria-label="圣诞树工具">
        <div className="guide-anchor fixed bottom-7 left-7 z-[35] pointer-events-none flex flex-col items-start gap-2.5 max-w-[88vw] md:max-w-md">
          <div
            aria-hidden={!isInstructionsOpen}
            className={`guide-panel glass-panel overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] rounded-2xl ${
              isInstructionsOpen
                ? 'max-h-[72vh] pointer-events-auto opacity-100 translate-y-0'
                : 'max-h-0 opacity-0 translate-y-4 pointer-events-none'
            }`}
          >
            <div className="p-5 overflow-y-auto max-h-[68vh] custom-scrollbar">
              <h2 className="text-base md:text-lg text-[#FFD700] mb-3 flex items-center justify-between border-b border-[#D4AF37]/30 pb-2">
                <span className="flex items-center gap-2">
                  <span>📜</span> 圣诞树互动秘籍
                </span>
                <button
                  tabIndex={isInstructionsOpen ? 0 : -1}
                  onClick={() => setIsInstructionsOpen(false)}
                  className="text-xs text-white/60 hover:text-white"
                >
                  收起
                </button>
              </h2>

              <div className="space-y-4 text-[#F5E6BF] text-xs md:text-sm leading-relaxed">
                <section>
                  <h3 className="text-[#FFF8DC] font-bold mb-1.5 flex items-center gap-1.5">
                    <span>📸</span> 拍立得画廊与背面手记
                  </h3>
                  <ul className="space-y-1 pl-1 text-white/85">
                    <li>▪ 点击树上任意照片展开拍立得特写，支持左右箭头或键盘 <code className="text-[#FFD700]">← / →</code> 翻页。</li>
                    <li>▪ <strong className="text-[#FFD700]">翻面彩蛋：</strong>在放大界面再次点击拍立得，卡片将 3D 翻转查看背面手写寄语！</li>
                  </ul>
                </section>

                <section>
                  <h3 className="text-[#FFF8DC] font-bold mb-1.5">🦌 和小鹿打招呼</h3>
                  <ul className="space-y-1 pl-1 text-white/85">
                    <li>▪ 轻点小鹿，它会歪头看你。双击让它跳一跳，长按可以摸摸它。</li>
                    <li>▪ 快速点一下红围巾，再点一下绿围巾，它们会走到树前，并肩抬头看星星。</li>
                  </ul>
                </section>

                <section>
                  <h3 className="text-[#FFF8DC] font-bold mb-1.5 flex items-center gap-1.5">
                    <span>🌌</span> 星云画廊 & 许愿星 & 惊喜信盒
                  </h3>
                  <ul className="space-y-1 pl-1 text-white/85">
                    <li>▪ 点击底部 <strong className="text-[#FFD700]">「星云」</strong>，圣诞树将化作漫天金尘散开，拍立得环绕悬浮。</li>
                    <li>▪ 点击 <strong className="text-[#FFD700]">「许愿」</strong> 挂上带爱心的星星，也可附上照片。选「查看我的愿望」左右滑动，找到自己挂过的星星。</li>
                    <li>▪ 点击右下角 <strong className="text-[#FFD700]">「礼盒」</strong> 飞出 6 封火漆信封，旁侧可点亮香槟金烟花秀。</li>
                  </ul>
                </section>

                <section>
                  <h3 className="text-[#FFF8DC] font-bold mb-1.5 flex items-center gap-1.5">
                    <span>🖐️</span> 摄像头魔法手势（右上角按需开启）
                  </h3>
                  <ul className="space-y-1 pl-1 text-white/85">
                    <li>▪ <strong className="text-white">单手移动：</strong>360° 牵引圣诞树视角跟随。</li>
                    <li>▪ <strong className="text-white">张开五指 🖐️：</strong>散开进入「星云」；<strong className="text-white">握拳 ✊：</strong>凝聚回「圣诞树」。</li>
                    <li>▪ <strong className="text-white">双手同框 🙌：</strong>自动感应并放大离镜头最近的一张拍立得。</li>
                    <li>▪ <strong className="text-[#FFD700]">比心/捏合 👌：</strong>食指与拇指轻触（OK 手势），召唤心形烟花与金色流星雨！</li>
                  </ul>
                </section>
              </div>
            </div>
          </div>

          <button
            onClick={() => setIsInstructionsOpen(!isInstructionsOpen)}
            aria-expanded={isInstructionsOpen}
            className="guide-button pointer-events-auto group glass-panel px-4 py-2.5 rounded-full flex items-center gap-2.5 hover:bg-[#D4AF37]/20 transition-all duration-300 hover:scale-105"
            aria-label="操作说明"
          >
            <ControlIcon name="guide" />
            <span className="text-base">💡</span>
            <span className="guide-label text-[#D4AF37] font-bold tracking-widest text-xs group-hover:text-white transition-colors">
              指南
            </span>
            <span
              className={`text-[#D4AF37] text-xs transition-transform duration-300 ${
                isInstructionsOpen ? 'rotate-180' : ''
              }`}
            >
              ▲
            </span>
          </button>
        </div>

        {/* ================= BOTTOM CENTER MAGIC DOCK ================= */}
        <div className="magic-dock fixed bottom-7 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex items-center gap-2 sm:gap-3 glass-panel px-3 py-2 rounded-full">
          {/* 1. Tree <-> Memory Nebula Mode Switch */}
          <button
            onClick={onToggleMode}
            className="px-3.5 py-2 rounded-full bg-gradient-to-r from-[#D4AF37]/25 to-[#8a6e18]/25 hover:from-[#D4AF37]/45 hover:to-[#B8860B]/45 border border-[#D4AF37]/60 text-[#FFF8DC] text-xs md:text-sm flex items-center gap-1.5 transition-all hover:scale-105"
            title="切换圣诞树 / 漫天拍立得星云"
          >
            <ControlIcon name={mode === TreeMode.FORMED ? 'galaxy' : 'tree'} />
            <span className="compact-label">{mode === TreeMode.FORMED ? '星云' : '圣诞树'}</span>
            <span>{mode === TreeMode.FORMED ? '🌌' : '🎄'}</span>
            <span className="whitespace-nowrap">
              {mode === TreeMode.FORMED ? '记忆星云' : '凝聚圣诞树'}
            </span>
          </button>

          {/* 2. Hang a Wishing Star */}
          <button
            onClick={()=>{setIsInstructionsOpen(false); onOpenWishModal();}}
            className="px-3.5 py-2 rounded-full hover:bg-[#D4AF37]/25 border border-transparent hover:border-[#D4AF37]/50 text-[#F5E6BF] text-xs md:text-sm flex items-center gap-1.5 transition-all hover:scale-105"
            title="挂许愿星或查看我的愿望" aria-label="许愿"
          >
            <ControlIcon name="wish" />
            <span className="compact-label">许愿</span>
            <span>🌟</span>
            <span className="whitespace-nowrap">许愿星</span>
            {wishCount > 0 && (
              <span className="wish-count px-1.5 py-0.5 rounded-full bg-[#D4AF37]/30 text-[#FFD700] text-[10px] leading-none">
                {wishCount}
              </span>
            )}
          </button>

          {/* 3. Instant Heart & Golden Meteor Shower */}
          <button
            onClick={onTriggerHeartMeteor}
            className="px-3 py-2 rounded-full hover:bg-[#D4AF37]/25 border border-transparent hover:border-[#D4AF37]/50 text-[#F5E6BF] text-xs md:text-sm flex items-center gap-1 transition-all hover:scale-105"
            title="召唤一场心形烟花与金色流星雨"
          >
            <ControlIcon name="meteor" />
            <span className="compact-label">流星</span>
            <span>💫</span>
            <span className="hidden md:inline whitespace-nowrap">流星许愿</span>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};
