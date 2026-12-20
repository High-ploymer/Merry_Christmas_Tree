import React, { useState, useRef } from 'react';
import { WishItem } from '../types';
import { compressImageFile } from '../utils/wishStorage';

const STAR_COLORS = [
  { name: '香槟金', hex: '#FFD700' },
  { name: '玫瑰粉', hex: '#FF9EAA' },
  { name: '极光翠', hex: '#50E3C2' },
  { name: '冰晶蓝', hex: '#8CC8FF' },
  { name: '圣诞红', hex: '#FF5E5E' },
];

interface WishModalProps {
  isOpen: boolean;
  viewingWish: WishItem | null;
  existingCount: number;
  onAddWish: (wish: WishItem) => Promise<void>;
  onDeleteWish?: (id: string) => void;
  onSwitchToCreate: () => void;
  onClose: () => void;
}

export const WishModal: React.FC<WishModalProps> = ({
  isOpen,
  viewingWish,
  existingCount,
  onAddWish,
  onDeleteWish,
  onSwitchToCreate,
  onClose,
}) => {
  const [sending,setSending] = useState(false);
  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');
  const [selectedColor, setSelectedColor] = useState(STAR_COLORS[0].hex);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [imageCaption, setImageCaption] = useState('');
  const [isProcessingImg, setIsProcessingImg] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileSelect = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setIsProcessingImg(true);
    try {
      const compressed = await compressImageFile(file, 1080, 0.84);
      setUploadedImage(compressed);
    } catch (err: any) {
      setUploadError(err?.message || '图片处理失败，请换一张图片试试');
    } finally {
      setIsProcessingImg(false);
    }
  };

  const handleRemoveImage = () => {
    setUploadedImage(null);
    setImageCaption('');
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const canSubmit = Boolean(text.trim() || uploadedImage) && !isProcessingImg && !sending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    // Place photo-wishes slightly clear of leaves so the hanging mini Polaroid sways freely
    const idx = existingCount;
    const yNorm = 0.34 + ((idx * 0.19) % 0.48); // 34% - 82% tree height
    const y = yNorm * 11.2;
    const extraClearance = uploadedImage ? 0.92 : 0.65;
    const r = 4.9 * (1 - yNorm) + extraClearance;
    const theta = idx * 2.15 + 0.9;

    const now = new Date();
    const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(
      now.getDate()
    ).padStart(2, '0')}`;

    const newWish: WishItem = {
      id: `wish-${Date.now()}`,
      text: text.trim(),
      author: author.trim() || '圣诞许愿人',
      color: selectedColor,
      createdAt: dateStr,
      position: [r * Math.cos(theta), y, r * Math.sin(theta)],
      ...(uploadedImage ? { imageUrl: uploadedImage } : {}),
      ...(uploadedImage && imageCaption.trim() ? { imageCaption: imageCaption.trim() } : {}),
    };

    setSending(true);
    try { await onAddWish(newWish); } finally { setSending(false); }

    // Reset form
    setText('');
    setUploadedImage(null);
    setImageCaption('');
    setUploadError(null);
    onClose();
  };

  return (
    <div
      className="wish-viewer fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in"
      onClick={sending ? undefined : onClose}
    >
      <div className="absolute inset-0 bg-black/78 backdrop-blur-md"></div>

      <div
        className="relative z-10 max-w-md w-full max-h-[90vh] overflow-y-auto custom-scrollbar bg-gradient-to-b from-[#081c13] to-[#040e09] border border-[#D4AF37]/60 rounded-2xl p-6 md:p-7 shadow-[0_25px_70px_rgba(0,0,0,0.92)] text-[#F5E6BF] font-serif animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={sending ? undefined : onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black transition-colors flex items-center justify-center text-sm"
          aria-label="关闭弹窗"
        >
          ✕
        </button>

        {viewingWish ? (
          /* ================= VIEW EXISTING WISH (TEXT OR PHOTO + WISH) ================= */
          <div className="text-center">
            <div
              className="w-12 h-12 mx-auto rounded-full flex items-center justify-center text-2xl mb-2.5 shadow-lg border border-white/20"
              style={{
                backgroundColor: `${viewingWish.color}22`,
                boxShadow: `0 0 26px ${viewingWish.color}66`,
              }}
            >
              {viewingWish.imageUrl ? '🌟' : '⭐'}
            </div>
            <div className="text-[11px] uppercase tracking-[0.25em] text-[#D4AF37]/80">
              Wishing Star
            </div>
            <h3 className="text-lg md:text-xl font-bold text-white mt-0.5">
              来自 {viewingWish.author} 的心愿
            </h3>

            {viewingWish.id.startsWith('wish-') && (
              <p className="mt-1 text-xs text-[#F5E6BF]/70">
                {viewingWish.canDelete ? '已送达站主 · 仅你和站主可见' : '本机记录 · 尚未确认送达'}
              </p>
            )}
            {/* Optional Polaroid Card when wish includes an uploaded photo */}
            {viewingWish.imageUrl && (
              <div className="mt-4 mx-auto max-w-[300px] bg-[#fcfaf4] p-3 pb-4 rounded-[4px] shadow-2xl border border-[#e6dec8] text-[#2a231d]">
                <div className="w-full bg-[#141414] rounded-[2px] overflow-hidden flex items-center justify-center max-h-[38vh]">
                  <img
                    src={viewingWish.imageUrl}
                    alt={viewingWish.imageCaption || viewingWish.author}
                    className="w-full max-h-[38vh] object-contain"
                  />
                </div>
                {viewingWish.imageCaption && (
                  <p className="mt-2.5 font-handwriting text-xl text-[#2a231d] leading-snug break-words">
                    {viewingWish.imageCaption}
                  </p>
                )}
              </div>
            )}

            {/* Wish Text Card */}
            {viewingWish.text ? (
              <div className="my-4 p-4 rounded-xl bg-black/45 border border-[#D4AF37]/30">
                <p className="font-handwriting text-xl md:text-2xl text-[#FFF8DC] leading-relaxed whitespace-pre-line">
                  “{viewingWish.text}”
                </p>
                <div className="mt-2 text-[11px] text-[#D4AF37]/70 text-right">
                  — {viewingWish.createdAt}
                </div>
              </div>
            ) : (
              <div className="my-3 text-xs text-[#D4AF37]/70">— {viewingWish.createdAt} —</div>
            )}

            <div className="mt-4 flex items-center justify-center gap-3">
              {onDeleteWish && (
                <button
                  onClick={() => {
                    onDeleteWish(viewingWish.id);
                    onClose();
                  }}
                  className="px-4 py-2 rounded-full border border-red-400/40 text-red-300 hover:bg-red-900/30 text-xs transition-colors"
                >
                  摘下这颗星
                </button>
              )}
              <button
                onClick={onSwitchToCreate}
                className="px-5 py-2 rounded-full bg-gradient-to-r from-[#D4AF37] to-[#B8860B] text-black font-bold text-xs md:text-sm shadow-lg hover:scale-105 transition-transform"
              >
                ✨ 我也要挂一颗许愿星
              </button>
            </div>
          </div>
        ) : (
          /* ================= CREATE NEW WISH (OPTIONAL PHOTO + CAPTION) ================= */
          <form onSubmit={handleSubmit}>
            <div className="text-center mb-4">
              <div className="text-3xl mb-1">🌟</div>
              <h3 className="text-xl font-bold text-[#FFD700]">挂上一颗圣诞许愿星</h3>
              <p className="text-xs text-[#F5E6BF]/70 mt-1">
                心愿、署名和照片会寄给站主。仅站主和使用此浏览器的你可见。
              </p>
            </div>

            <fieldset disabled={sending} className="space-y-3.5 min-w-0">
              {/* 1. Star Color */}
              <div>
                <label className="block text-xs text-[#D4AF37] mb-1.5">选择星光颜色</label>
                <div className="flex items-center gap-2">
                  {STAR_COLORS.map((c) => (
                    <button
                      type="button"
                      key={c.hex}
                      onClick={() => setSelectedColor(c.hex)}
                      className={`flex-1 py-1.5 rounded-lg border text-xs flex flex-col items-center gap-1 transition-all ${
                        selectedColor === c.hex
                          ? 'border-white bg-white/15 scale-105'
                          : 'border-white/15 bg-black/30 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full"
                        style={{
                          backgroundColor: c.hex,
                          boxShadow: `0 0 10px ${c.hex}`,
                        }}
                      ></span>
                      <span className="text-[10px]">{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Wish Text */}
              <div>
                <label className="block text-xs text-[#D4AF37] mb-1.5">
                  圣诞 / 新年心愿 {uploadedImage ? '（选填）' : ''}
                </label>
                <textarea
                  rows={2}
                  maxLength={140}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="写下你的愿望，愿新的一年平安喜乐、万事顺遂……"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-[#D4AF37]/40 focus:border-[#FFD700] focus:outline-none text-white text-sm resize-none"
                />
              </div>

              {/* 3. Optional Photo + Polaroid Caption Upload */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-[#D4AF37]">
                    📸 附上照片与配文（可选）
                  </label>
                  {uploadedImage && (
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="text-[11px] text-red-300 hover:text-red-200"
                    >
                      ✕ 移除照片
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileSelect(e.target.files?.[0])}
                />

                {!uploadedImage ? (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFileSelect(e.dataTransfer.files?.[0]);
                    }}
                    className="w-full py-4 px-3 rounded-xl border border-dashed border-[#D4AF37]/45 hover:border-[#FFD700] bg-black/35 hover:bg-[#D4AF37]/10 cursor-pointer transition-all flex flex-col items-center justify-center text-center gap-1"
                  >
                    <span className="text-xl">{isProcessingImg ? '⏳' : '🖼️'}</span>
                    <span className="text-xs text-[#F5E6BF]/85">
                      {isProcessingImg ? '正在冲印拍立得...' : '点击或拖拽上传一张照片（选填）'}
                    </span>
                    <span className="text-[10px] text-white/45">
                      上传后会化作迷你拍立得悬挂在你的许愿星下方
                    </span>
                  </div>
                ) : (
                  /* Live Mini Polaroid Preview with Inline Caption Input */
                  <div className="mx-auto max-w-[240px] bg-[#fcfaf4] p-2.5 pb-3 rounded-[4px] shadow-xl text-[#2a231d]">
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="relative w-full bg-[#161616] rounded-[2px] overflow-hidden flex items-center justify-center max-h-40 cursor-pointer group"
                      title="点击更换照片"
                    >
                      <img
                        src={uploadedImage}
                        alt="Preview"
                        className="w-full max-h-40 object-contain"
                      />
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs">
                        点击更换照片
                      </div>
                    </div>

                    <input
                      type="text"
                      maxLength={28}
                      value={imageCaption}
                      onChange={(e) => setImageCaption(e.target.value)}
                      placeholder="写一句照片配文（选填）..."
                      className="mt-2 w-full px-2 py-1 text-center font-handwriting text-lg text-[#2a231d] placeholder-[#9e9484] bg-transparent border-b border-[#dfd6c3] focus:border-[#b8860b] focus:outline-none"
                    />
                  </div>
                )}

                {uploadError && (
                  <p className="mt-1 text-xs text-red-300">{uploadError}</p>
                )}
              </div>

              {/* 4. Author Signature */}
              <div>
                <label className="block text-xs text-[#D4AF37] mb-1">署名（选填）</label>
                <input
                  type="text"
                  maxLength={16}
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="你的名字或昵称"
                  className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-[#D4AF37]/40 focus:border-[#FFD700] focus:outline-none text-white text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full py-3 rounded-full bg-gradient-to-r from-[#D4AF37] via-[#FFE484] to-[#D4AF37] disabled:opacity-40 disabled:cursor-not-allowed text-black font-bold text-sm tracking-wider shadow-[0_0_25px_rgba(212,175,55,0.5)] hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                {sending ? '正在寄送…' : uploadedImage ? '✨ 带着照片与心愿飞上树梢' : '✨ 化作许愿星飞向树梢'}
              </button>
            </fieldset>
          </form>
        )}
      </div>
    </div>
  );
};
