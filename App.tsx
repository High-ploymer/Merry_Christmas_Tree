import React, { useState, Suspense, useEffect, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { Experience } from './components/Experience';
import { UIOverlay } from './components/UIOverlay';
import { GestureController } from './components/GestureController';
import { FireworksButton } from './components/FireworksButton';
import { ZoomControls } from './components/ZoomControls';
import { LettersOverlay } from './components/LettersOverlay';
import { GiftBox } from './components/GiftBox';
import { PolaroidModal } from './components/PolaroidModal';
import { WishNavigator } from './components/WishNavigator';
import { WishModal } from './components/WishModal';
import { soundEngine } from './utils/soundEngine';
import {
  loadLocalWishes,
  saveLocalWishes,
  fetchRemoteWishes,
  pushRemoteWish,
  deleteRemoteWish,
} from './utils/wishStorage';
import { PhotoItem, TreeMode, WishItem } from './types';

const DEFAULT_SEED_WISHES: WishItem[] = [
  {
    id: 'seed-wish-1',
    text: '愿岁岁常欢愉，万事皆胜意，我们永远拥有热泪盈眶的勇气与温暖。',
    author: '圣诞树守护星',
    color: '#FFD700',
    createdAt: '2026.12.25',
    position: [1.65, 8.2, 1.35],
  },
];

class ErrorBoundary extends React.Component<{ children: React.ReactNode; onReady: () => void }, { hasError: boolean }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: any, errorInfo: any) {
    this.props.onReady();
    console.error('Error loading 3D scene:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/85 text-[#D4AF37] font-serif p-8 text-center">
          <div>
            <h2 className="text-2xl mb-2">场景加载遇到了一点小问题</h2>
            <p className="opacity-70">请点击重试刷新 3D 圣诞树资源。</p>
            <button
              onClick={() => this.setState({ hasError: false })}
              className="mt-4 px-5 py-2 rounded-full border border-[#D4AF37] hover:bg-[#D4AF37] hover:text-black transition-colors"
            >
              重新点亮
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function buildFallbackPhotos(): PhotoItem[] {
  return Array.from({ length: 22 }, (_, idx) => {
    const num = idx + 1;
    return {
      id: num,
      url: `/photos/photo${num}.jpg`,
      thumbUrl: `/photos/thumbs/photo${num}.jpg`,
      caption: `圣诞记忆 · 第 ${num} 帧`,
      date: `Memory · ${String(num).padStart(2, '0')}`,
      backNote: '',
    };
  });
}

async function loadTreePreviews(): Promise<Record<string, string>> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 4000);
  try {
    const response = await fetch('/photos/tree-previews.json', {signal: ctl.signal});
    if (response.ok) return await response.json();
  } catch { /* Keep the ordinary thumbnail path. */ }
  finally { clearTimeout(timer); }
  return {};
}

export default function App({hasStarted, onReady}: {hasStarted: boolean; onReady: () => void}) {
  // Start in CHAOS behind the wax-seal intro curtain; crystallizes into FORMED when opened!
  const [mode, setMode] = useState<TreeMode>(TreeMode.CHAOS);

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [wishes, setWishes] = useState<WishItem[]>(DEFAULT_SEED_WISHES);

  const [handPosition, setHandPosition] = useState<{ x: number; y: number; detected: boolean }>({
    x: 0.5,
    y: 0.5,
    detected: false,
  });
  const [isGestureEnabled, setIsGestureEnabled] = useState(false);
  const [twoHandsDetected, setTwoHandsDetected] = useState(false);
  const [closestPhotoIndex, setClosestPhotoIndex] = useState<number | null>(null);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null);

  // Wish Modal state
  const [isWishModalOpen, setIsWishModalOpen] = useState(false);
  const [viewingWish, setViewingWish] = useState<WishItem | null>(null);

  const [wishMenu, setWishMenu] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [flightId, setFlightId] = useState<string | null>(null);
  const myWishes = React.useMemo(() => wishes.filter(w => !w.id.startsWith('seed-')).reverse(), [wishes]);
  const selectedWish = myWishes.find(w=>w.id===focusId);
  const featuredWish = selectedWish || myWishes.find(w=>w.id===flightId);
  const closeFinder = () => { setFocusId(null); setWishMenu(false); };
  const createWish = () => { closeFinder(); setViewingWish(null); setIsWishModalOpen(true); };
  useEffect(() => {
    if (!flightId) return;
    const timer = window.setTimeout(()=>setFlightId(null), 3600);
    return () => window.clearTimeout(timer);
  }, [flightId]);

  // Audio & Atmosphere state
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [musicPulse, setMusicPulse] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(28);
  const [isFireworksActive, setIsFireworksActive] = useState(false);
  const [specialBurstSignal, setSpecialBurstSignal] = useState(0);
  const [lockMode, setLockMode] = useState(false);
  const [isGiftBoxOpen, setIsGiftBoxOpen] = useState(false);
  const [toastText, setToastText] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    setTimeout(() => {
      setToastText((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  // Load author's pre-written photos & captions directly from public/photos/photos.json
  useEffect(() => {
    const loadPhotosConfig = async () => {
      try {
        // Clear any legacy localStorage draft so edits to photos.json always reflect immediately
        try {
          localStorage.removeItem('merry_christmas_tree_photos_v2');
        } catch {}

        const [res, previews] = await Promise.all([
          fetch('/photos/photos.json', {cache:'no-cache'}),
          import.meta.env.PROD ? loadTreePreviews() : Promise.resolve({}),
        ]);
        if (res.ok) {
          const data: PhotoItem[] = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            // Previews are generated from the same thumbnails during the production build.
            // A missing pack, or an older deployment, falls back to the regular thumbnails.
            setPhotos(data.map(photo => ({...photo, treeUrl: previews[photo.thumbUrl || '']})));
            return;
          }
        }
        setPhotos(buildFallbackPhotos());
      } catch {
        setPhotos(buildFallbackPhotos());
      }
    };

    loadPhotosConfig();
  }, []);

  // Keep old local wishes on this device. Never persist private cloud data in IndexedDB.
  useEffect(() => {
    let mounted = true;
    const initWishes = async () => {
      const local = await loadLocalWishes(DEFAULT_SEED_WISHES);
      if (!mounted) return;
      const personal = local.filter(w=>w.canDelete===undefined);
      setWishes(personal);
      const remote = await fetchRemoteWishes();
      if (mounted && remote !== null) {
        setWishes(prev=>Array.from(new Map([...prev,...remote].map(w=>[w.id,w])).values()));
      }
    };
    initWishes();
    return () => {
      mounted = false;
    };
  }, []);

  // Subscribe to music-box beat for subtle 3D tree light breathing
  useEffect(() => {
    return soundEngine.subscribeBeat((pulse) => {
      setMusicPulse(pulse);
    });
  }, []);

  useEffect(() => {
    if (!hasStarted) return;
    setMode(TreeMode.FORMED);
    const timer = window.setTimeout(() => {
      soundEngine.startBgm();
      setIsMusicPlaying(true);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [hasStarted]);

  // The large handwriting family is only needed for full-size photos and wishes.
  useEffect(() => {
    if (selectedPhotoIndex !== null || isWishModalOpen || closestPhotoIndex !== null) {
      void import('@fontsource/ma-shan-zheng').catch(() => {});
    }
  }, [selectedPhotoIndex, isWishModalOpen, closestPhotoIndex]);

  const handleToggleMusic = () => {
    const playing = soundEngine.toggleBgm();
    setIsMusicPlaying(playing);
  };

  const toggleMode = () => {
    soundEngine.playChime();
    setMode((prev) => {
      const next = prev === TreeMode.FORMED ? TreeMode.CHAOS : TreeMode.FORMED;
      showToast(
        next === TreeMode.CHAOS
          ? '🌌 已展开「漫天拍立得记忆星云」'
          : '🎄 星尘已凝聚回「圣诞记忆之树」'
      );
      return next;
    });
  };

  const handleTriggerHeartMeteor = useCallback(() => {
    soundEngine.playChime();
    setSpecialBurstSignal((n) => n + 1);
    showToast('💫 心形烟花与金色流星雨已绽放！');
  }, [showToast]);

  const handleAddWish = async (newWish: WishItem) => {
    const saved = await pushRemoteWish(newWish);
    soundEngine.playChime();
    setWishes(prev => {
      const updated = [...prev.filter(w=>w.id!==newWish.id), saved || newWish];
      if (!saved) saveLocalWishes(updated.filter(w=>w.canDelete===undefined));
      return updated;
    });
    setMode(TreeMode.FORMED);
    setFlightId(newWish.id);
    showToast(saved ? '🌟 已寄到站主的许愿信箱' : '未确认送达，已尝试保存在本机。请联网刷新后查看');
  };

  const handleDeleteWish = async (id: string) => {
    const wish = wishes.find(w => w.id === id);
    if (!wish || wish.canDelete === false) return;
    if (wish.canDelete && !(await deleteRemoteWish(id))) {
      showToast('未能撤回云端愿望，请稍后重试');
      return;
    }
    setWishes((prev) => {
      const updated = prev.filter((w) => w.id !== id);
      saveLocalWishes(updated.filter(w=>w.canDelete===undefined));
      return updated;
    });
    if (id===focusId) setFocusId(myWishes.find(w=>w.id!==id)?.id || null);
    showToast('已摘下该许愿星');
  };

  const handleGiftBoxToggle = (isOpen: boolean) => {
    soundEngine.playPaperFlip();
    setIsGiftBoxOpen(isOpen);
    if (isOpen) {
      showToast('🎁 惊喜信盒已开启，点击环绕树身的火漆信封阅读');
    }
  };

  const handleFireworksActiveChange = (isActive: boolean) => {
    setIsFireworksActive(isActive);
    setLockMode(isActive);
  };

  const isAnyModalOpen =
    !hasStarted ||
    selectedPhotoIndex !== null ||
    isWishModalOpen || wishMenu || !!featuredWish;

  return (
    <div className={(featuredWish ? 'wish-stage-active ' : '') + "tree-stage w-full h-full relative bg-gradient-to-b from-[#010503] via-[#02170d] to-[#08291b] overflow-hidden"}>
      <ErrorBoundary onReady={onReady}>
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 4, 24], fov: 45 }}
          gl={{ antialias: false, stencil: false, alpha: false }}
          shadows
        >
          <Suspense fallback={null}>
            <Experience
              onReady={onReady}
              mode={featuredWish ? TreeMode.FORMED : mode}
              featured={featuredWish}
              flying={!!flightId}
              quiet={isAnyModalOpen || closestPhotoIndex !== null}
              fireworks={isFireworksActive}
              burst={specialBurstSignal}
              gift={isGiftBoxOpen}
              handPosition={handPosition}
              photos={photos}
              wishes={wishes}
              twoHandsDetected={!featuredWish && twoHandsDetected}
              onClosestPhotoChange={setClosestPhotoIndex}
              onPhotoClick={(idx) => {
                soundEngine.playPaperFlip();
                setSelectedPhotoIndex(idx);
              }}
              onSelectWish={(wish) => {
                soundEngine.playChime();
                setViewingWish(wish);
                setIsWishModalOpen(true);
              }}
              zoomLevel={zoomLevel}
              onZoomSync={setZoomLevel}
              autoRotate={!isAnyModalOpen && !isGiftBoxOpen}
              musicPulse={musicPulse}
            />
          </Suspense>
        </Canvas>
      </ErrorBoundary>

      {/* Main HUD & Controls (visible once curtain opens) */}
      {hasStarted && (
        <>
          <UIOverlay
            mode={mode}
            onToggleMode={toggleMode}
            isFireworksActive={isFireworksActive}
            isMusicPlaying={isMusicPlaying}
            onToggleMusic={handleToggleMusic}
            isGestureEnabled={isGestureEnabled}
            onToggleGesture={() => setIsGestureEnabled((v) => !v)}
            onOpenWishModal={() => setWishMenu(true)}
            onTriggerHeartMeteor={handleTriggerHeartMeteor}
            wishCount={myWishes.length}
          >
            <FireworksButton
              mode={mode}
              durationMinutes={5}
              specialBurstSignal={specialBurstSignal}
              onActiveChange={handleFireworksActiveChange}
            />

            <GiftBox onToggle={handleGiftBoxToggle} isOpen={isGiftBoxOpen} />
          </UIOverlay>

          <ZoomControls zoomLevel={zoomLevel} onZoomChange={setZoomLevel} />

          <GestureController
            isEnabled={isGestureEnabled}
            onClose={() => setIsGestureEnabled(false)}
            currentMode={mode}
            onModeChange={setMode}
            onHandPosition={(x, y, detected) => setHandPosition({ x, y, detected })}
            onTwoHandsDetected={setTwoHandsDetected}
            onHeartGesture={handleTriggerHeartMeteor}
            lockMode={lockMode || !!featuredWish || wishMenu || isWishModalOpen}
          />

          <LettersOverlay
            isGiftBoxOpen={isGiftBoxOpen}
            onLetterOpenSound={() => soundEngine.playPaperFlip()}
          />
        </>
      )}

      {/* Floating Golden Toast Notification */}
      {toastText && (
        <div className="tree-toast fixed top-24 left-1/2 -translate-x-1/2 z-40 pointer-events-none animate-fade-in">
          <div className="px-5 py-2 rounded-full bg-black/80 backdrop-blur-md border border-[#D4AF37]/70 text-[#FFF8DC] text-xs md:text-sm font-serif shadow-[0_0_25px_rgba(212,175,55,0.35)] whitespace-nowrap">
            {toastText}
          </div>
        </div>
      )}

      {/* Two-Hand Gesture Auto-Preview Polaroid */}
      {!isAnyModalOpen && closestPhotoIndex !== null &&
        selectedPhotoIndex === null &&
        photos[closestPhotoIndex] && (
          <PolaroidModal
            photos={photos}
            currentIndex={closestPhotoIndex}
            isGestureOnly={true}
          />
        )}

      {/* Interactive Click-to-View 3D Flip Polaroid Gallery */}
      {selectedPhotoIndex !== null && photos[selectedPhotoIndex] && (
        <PolaroidModal
          photos={photos}
          currentIndex={selectedPhotoIndex}
          onClose={() => setSelectedPhotoIndex(null)}
          onNavigate={(newIdx) => {
            soundEngine.playPaperFlip();
            setSelectedPhotoIndex(newIdx);
          }}
          onFlipSound={() => soundEngine.playPaperFlip()}
        />
      )}

      {flightId && <div className="wish-flight-shield" aria-hidden="true" />}
      {(wishMenu || selectedWish) && !isWishModalOpen && (
        <WishNavigator wishes={myWishes} selected={selectedWish}
          onChoose={id=>{setWishMenu(false); setFocusId(id); soundEngine.playChime();}}
          onRead={()=>{if (selectedWish) {setViewingWish(selectedWish);setIsWishModalOpen(true);}}}
          onCreate={createWish} onClose={closeFinder}/>
      )}
      {/* Wishing Star Modal (Create & View) */}
      <WishModal
        isOpen={isWishModalOpen}
        viewingWish={viewingWish}
        existingCount={wishes.length}
        onAddWish={handleAddWish}
        onDeleteWish={viewingWish?.canDelete === false ? undefined : handleDeleteWish}
        onSwitchToCreate={createWish}
        onClose={() => setIsWishModalOpen(false)}
      />
    </div>
  );
}
