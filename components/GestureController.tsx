import React, { useEffect, useRef, useState } from 'react';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { TreeMode } from '../types';

interface GestureControllerProps {
  isEnabled: boolean;
  onClose: () => void;
  onModeChange: (mode: TreeMode) => void;
  currentMode: TreeMode;
  onHandPosition?: (x: number, y: number, detected: boolean) => void;
  onTwoHandsDetected?: (detected: boolean) => void;
  onHeartGesture?: () => void;
  lockMode?: boolean;
}

export const GestureController: React.FC<GestureControllerProps> = ({
  isEnabled,
  onClose,
  onModeChange,
  currentMode,
  onHandPosition,
  onTwoHandsDetected,
  onHeartGesture,
  lockMode = false,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [gestureStatus, setGestureStatus] = useState<string>('正在唤醒魔法镜头...');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [handPos, setHandPos] = useState<{ x: number; y: number } | null>(null);

  const lastModeRef = useRef<TreeMode>(currentMode);
  const lockModeRef = useRef<boolean>(lockMode);
  const openFrames = useRef(0);
  const closedFrames = useRef(0);
  const pinchFrames = useRef(0);
  const lastHeartTimeRef = useRef(0);

  const CONFIDENCE_THRESHOLD = 6;

  useEffect(() => {
    lastModeRef.current = currentMode;
  }, [currentMode]);

  useEffect(() => {
    lockModeRef.current = lockMode;
  }, [lockMode]);

  useEffect(() => {
    if (!isEnabled) {
      setIsLoaded(false);
      setHandPos(null);
      setErrorMessage(null);
      onHandPosition?.(0.5, 0.5, false);
      onTwoHandsDetected?.(false);
      return;
    }

    let handLandmarker: HandLandmarker | null = null;
    let animationFrameId: number;
    let activeStream: MediaStream | null = null;
    let isCancelled = false;

    const setupMediaPipe = async () => {
      setErrorMessage(null);
      setGestureStatus('正在加载手势模型...');

      try {
        // Load MediaPipe WASM directly from local /wasm directory (zero external CDN dependency)
        const {FilesetResolver, HandLandmarker} = await import('@mediapipe/tasks-vision');
        if (isCancelled) return;
        const vision = await FilesetResolver.forVisionTasks('/wasm');
        if (isCancelled) return;

        handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `/models/hand_landmarker.task`,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
        });
        if (isCancelled) {
          handLandmarker.close();
          return;
        }

        await startWebcam();
      } catch (error) {
        console.error('Error initializing MediaPipe:', error);
        if (!isCancelled) {
          setErrorMessage('手势模型加载失败，请检查网络或本地模型文件');
          setGestureStatus('手势暂不可用');
        }
      }
    };

    const startWebcam = async () => {
      const isSecure =
        window.location.protocol === 'https:' ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';

      if (!isSecure) {
        setErrorMessage('浏览器要求 HTTPS 或 localhost 环境才能开启摄像头');
        setGestureStatus('需要 HTTPS');
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorMessage('当前浏览器不支持摄像头访问');
        return;
      }

      try {
        setGestureStatus('等待摄像头授权...');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, facingMode: 'user' },
        });

        if (isCancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        activeStream = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadeddata = () => {
            if (!isCancelled) {
              setIsLoaded(true);
              setGestureStatus('请将手放入取景框');
              predictWebcam();
            }
          };
        }
      } catch (err) {
        console.warn('Camera permission denied:', err);
        if (!isCancelled) {
          setErrorMessage('未授予摄像头权限，仍可使用鼠标/触控自由体验全部功能');
          setGestureStatus('未开启摄像头权限');
        }
      }
    };

    const drawSingleHandSkeleton = (
      landmarks: any[],
      ctx: CanvasRenderingContext2D,
      canvas: HTMLCanvasElement
    ) => {
      const connections = [
        [0, 1], [1, 2], [2, 3], [3, 4],
        [0, 5], [5, 6], [6, 7], [7, 8],
        [0, 9], [9, 10], [10, 11], [11, 12],
        [0, 13], [13, 14], [14, 15], [15, 16],
        [0, 17], [17, 18], [18, 19], [19, 20],
        [5, 9], [9, 13], [13, 17],
      ];

      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#D4AF37';
      connections.forEach(([start, end]) => {
        const s = landmarks[start];
        const e = landmarks[end];
        ctx.beginPath();
        ctx.moveTo(s.x * canvas.width, s.y * canvas.height);
        ctx.lineTo(e.x * canvas.width, e.y * canvas.height);
        ctx.stroke();
      });

      landmarks.forEach((lm) => {
        ctx.beginPath();
        ctx.arc(lm.x * canvas.width, lm.y * canvas.height, 2.8, 0, 2 * Math.PI);
        ctx.fillStyle = '#FFE484';
        ctx.fill();
      });
    };

    const drawAllHands = (allLandmarks: any[][]) => {
      if (!canvasRef.current || !videoRef.current) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      allLandmarks.forEach((landmarks) => drawSingleHandSkeleton(landmarks, ctx, canvas));
    };

    const detectGesture = (landmarks: any[]) => {
      const wrist = landmarks[0];
      const palmCenterX =
        (landmarks[0].x + landmarks[5].x + landmarks[9].x + landmarks[13].x + landmarks[17].x) / 5;
      const palmCenterY =
        (landmarks[0].y + landmarks[5].y + landmarks[9].y + landmarks[13].y + landmarks[17].y) / 5;

      setHandPos({ x: palmCenterX, y: palmCenterY });
      onHandPosition?.(palmCenterX, palmCenterY, true);

      // Reference hand size: wrist (0) to middle MCP (9)
      const handScale = Math.max(
        0.05,
        Math.hypot(landmarks[9].x - wrist.x, landmarks[9].y - wrist.y)
      );

      // 1. Check Finger-Heart / Pinch Gesture (Thumb tip 4 & Index tip 8 close together)
      const pinchDist = Math.hypot(
        landmarks[4].x - landmarks[8].x,
        landmarks[4].y - landmarks[8].y
      );

      const fingerTips = [8, 12, 16, 20];
      const fingerBases = [5, 9, 13, 17];
      let extendedFingers = 0;

      for (let i = 0; i < 4; i++) {
        const tip = landmarks[fingerTips[i]];
        const base = landmarks[fingerBases[i]];
        const distTip = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
        const distBase = Math.hypot(base.x - wrist.x, base.y - wrist.y);
        if (distTip > distBase * 1.48) {
          extendedFingers++;
        }
      }

      const thumbTip = landmarks[4];
      const thumbBase = landmarks[2];
      if (
        Math.hypot(thumbTip.x - wrist.x, thumbTip.y - wrist.y) >
        Math.hypot(thumbBase.x - wrist.x, thumbBase.y - wrist.y) * 1.22
      ) {
        extendedFingers++;
      }

      // Pinch / Finger-Heart Easter Egg (OK gesture or Korean finger-heart)
      const indexThumbTouching = pinchDist < handScale * 0.34;
      const middleExtended =
        Math.hypot(landmarks[12].x - wrist.x, landmarks[12].y - wrist.y) >
        Math.hypot(landmarks[9].x - wrist.x, landmarks[9].y - wrist.y) * 1.45;

      if (indexThumbTouching && middleExtended) {
        pinchFrames.current++;
        setGestureStatus('👌 感应比心捏合 · 召唤流星烟花');
        const now = Date.now();
        if (pinchFrames.current >= 7 && now - lastHeartTimeRef.current > 3200) {
          lastHeartTimeRef.current = now;
          pinchFrames.current = 0;
          onHeartGesture?.();
        }
        return;
      } else {
        pinchFrames.current = Math.max(0, pinchFrames.current - 1);
      }

      // 2. Open Hand -> CHAOS (Memory Nebula)
      if (extendedFingers >= 4) {
        openFrames.current++;
        closedFrames.current = 0;
        setGestureStatus('🖐️ 张开手掌 · 漫天记忆星云');

        if (openFrames.current > CONFIDENCE_THRESHOLD) {
          if (lastModeRef.current !== TreeMode.CHAOS && !lockModeRef.current) {
            lastModeRef.current = TreeMode.CHAOS;
            onModeChange(TreeMode.CHAOS);
          }
        }
      } else if (extendedFingers <= 1) {
        // 3. Closed Fist -> FORMED (Christmas Tree)
        closedFrames.current++;
        openFrames.current = 0;
        setGestureStatus('✊ 握拳凝聚 · 圣诞记忆之树');

        if (closedFrames.current > CONFIDENCE_THRESHOLD) {
          if (lastModeRef.current !== TreeMode.FORMED && !lockModeRef.current) {
            lastModeRef.current = TreeMode.FORMED;
            onModeChange(TreeMode.FORMED);
          }
        }
      } else {
        setGestureStatus('✨ 移动手掌旋转视角');
        openFrames.current = 0;
        closedFrames.current = 0;
      }
    };

    const predictWebcam = () => {
      if (isCancelled || !handLandmarker || !videoRef.current) return;

      if (videoRef.current.videoWidth > 0) {
        const result = handLandmarker.detectForVideo(videoRef.current, performance.now());

        if (result.landmarks && result.landmarks.length > 0) {
          const twoHands = result.landmarks.length >= 2;
          onTwoHandsDetected?.(twoHands);
          drawAllHands(result.landmarks);

          if (twoHands) {
            setGestureStatus('🙌 双手同框 · 感应最近拍立得');
          }
          detectGesture(result.landmarks[0]);
        } else {
          setGestureStatus('等待手掌入镜...');
          setHandPos(null);
          onHandPosition?.(0.5, 0.5, false);
          onTwoHandsDetected?.(false);

          if (canvasRef.current) {
            const ctx = canvasRef.current.getContext('2d');
            ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
          }
          openFrames.current = Math.max(0, openFrames.current - 1);
          closedFrames.current = Math.max(0, closedFrames.current - 1);
        }
      }

      animationFrameId = requestAnimationFrame(predictWebcam);
    };

    setupMediaPipe();

    return () => {
      isCancelled = true;
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (handLandmarker) handLandmarker.close();
      if (activeStream) {
        activeStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [isEnabled, onModeChange]);

  if (!isEnabled) return null;

  return (
    <div className="gesture-panel fixed top-20 right-6 z-[35] flex flex-col items-end pointer-events-auto font-serif">
      <div className="w-56 md:w-64 rounded-xl overflow-hidden border border-[#D4AF37]/70 bg-black/80 backdrop-blur-md shadow-[0_10px_35px_rgba(0,0,0,0.75)]">
        {/* Mini Header Bar */}
        <div className="px-3 py-1.5 bg-black/70 border-b border-[#D4AF37]/30 flex items-center justify-between text-xs">
          <span className="text-[#FFD700] truncate max-w-[165px]">{gestureStatus}</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setIsMinimized(!isMinimized)}
              className="w-5 h-5 rounded hover:bg-white/10 text-[#F5E6BF] flex items-center justify-center"
              title={isMinimized ? '展开画面' : '折叠画面'}
            >
              {isMinimized ? '▢' : '—'}
            </button>
            <button
              onClick={onClose}
              className="w-5 h-5 rounded hover:bg-red-900/50 text-[#F5E6BF] flex items-center justify-center"
              title="关闭手势识别并释放摄像头"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Camera Feed */}
        <div
          className={`relative w-full transition-all duration-300 bg-black ${
            isMinimized ? 'h-0 overflow-hidden' : 'aspect-[4/3]'
          }`}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover transform -scale-x-100 transition-opacity duration-500 ${
              isLoaded ? 'opacity-90' : 'opacity-0'
            }`}
          />
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full object-cover transform -scale-x-100 pointer-events-none z-10"
          />

          {handPos && (
            <div
              className="absolute w-2.5 h-2.5 bg-[#FFD700] rounded-full border border-white shadow-[0_0_8px_#FFD700] z-20"
              style={{
                left: `${(1 - handPos.x) * 100}%`,
                top: `${handPos.y * 100}%`,
                transform: 'translate(-50%, -50%)',
              }}
            />
          )}

          {errorMessage && (
            <div className="absolute inset-0 p-3 flex items-center justify-center text-center text-xs text-[#F5E6BF]/85 bg-black/85">
              {errorMessage}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
