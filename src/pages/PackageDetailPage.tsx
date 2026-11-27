import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams, Link } from 'react-router-dom';
import { useGame } from '../store/GameContext.js';
import {
  getPackageById,
  getTotalPotentialXpForPackage,
  getPackageImageUrl,
  getReviewAvatarUrl,
} from '../data/questPackages.js';
import { formatVnd } from '../domain/cart.js';
import { hexToRgbString } from '../domain/themeColors.js';
import { Card } from '../components/ui/Card.js';
import { Button } from '../components/ui/Button.js';
import { DifficultyBadge } from '../components/ui/Badge.js';
import {
  Layers,
  ShoppingBag,
  CheckCircle2,
  Star,
  StarHalf,
  Users,
  Target,
  ArrowLeft,
  Sparkles,
  X,
} from 'lucide-react';

export const PackageDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { state, dispatch } = useGame();
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});
  const [lightboxAvatar, setLightboxAvatar] = useState<{ src: string; alt: string } | null>(null);

  useEffect(() => {
    setLightboxAvatar(null);
  }, [id]);

  useEffect(() => {
    if (!lightboxAvatar) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxAvatar(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [lightboxAvatar]);

  const pkg = id ? getPackageById(id) : undefined;

  if (!pkg) {
    return (
      <div className="py-16 text-center space-y-4 max-w-md mx-auto">
        <div className="w-16 h-16 mx-auto rounded-full bg-rose-950/60 border border-rose-500/50 flex items-center justify-center text-rose-400">
          <Layers className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold font-heading text-slate-100">
          Không Tìm Thấy Gói Nhiệm Vụ
        </h2>
        <p className="text-caption text-slate-400">
          Đường dẫn không tồn tại hoặc gói nhiệm vụ đã bị xóa khỏi catalog.
        </p>
        <Link to="/packages">
          <Button variant="primary" size="sm">
            Quay Lại Danh Mục Gói
          </Button>
        </Link>
      </div>
    );
  }

  const isOwned = state.unlockedPackages.includes(pkg.id);
  const isInCart = state.cart.includes(pkg.id);
  const totalPotentialXp = getTotalPotentialXpForPackage(pkg);

  const handleAddToCart = () => {
    dispatch({ type: 'ADD_TO_CART', payload: { packageId: pkg.id } });
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Back button */}
      <Link
        to="/packages"
        className="inline-flex items-center gap-1.5 text-caption font-semibold text-slate-400 hover:text-slate-200 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Quay lại danh mục Quest Packages</span>
      </Link>

      {/* Hero Overview Card */}
      <Card
        variant="surface"
        className="p-6 sm:p-8 relative overflow-hidden themed-gradient-card-static"
        style={
          {
            '--card-color': pkg.color,
            '--card-accent': pkg.accentColor,
            '--card-rgb': hexToRgbString(pkg.accentColor),
          } as React.CSSProperties
        }
      >
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-3 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-caption font-bold text-violet-300 uppercase font-pixel tracking-wider">
                {pkg.category}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-violet-950/80 border border-violet-500/40 text-violet-300 text-caption font-semibold">
                {pkg.difficultyLevel}
              </span>
              {isOwned && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-500/50 text-emerald-300 text-caption font-bold font-pixel">
                  ĐÃ MỞ KHÓA
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              {pkg.image && (
                <div className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-2xl overflow-hidden bg-[#0B1124] border-2 border-indigo-300/35 p-1 shadow-lg shadow-indigo-950/40">
                  <img
                    src={getPackageImageUrl(pkg)}
                    alt={pkg.title}
                    className="w-full h-full object-cover rounded-xl bg-[#0B1124]"
                  />
                </div>
              )}
              <div className="space-y-1">
                <h1 className="text-2xl sm:text-4xl font-black font-heading text-slate-100">
                  {pkg.title}
                </h1>
                <p className="text-body text-slate-300 leading-relaxed max-w-2xl">
                  {pkg.fullDescription}
                </p>
              </div>
            </div>

            <div className="package-summary flex flex-wrap items-center gap-x-4 gap-y-2 text-caption font-pixel text-slate-400 pt-2">
              <span>{pkg.tasks.length} Nhiệm vụ</span>
              <span>•</span>
              <span className="text-amber-300 font-bold">+{totalPotentialXp} XP Tiềm năng</span>
              <span>•</span>
              <span className="text-cyan-300">Thưởng Boss: +{pkg.clearBonusXp} XP</span>
            </div>
          </div>

          {/* Action Price Box */}
          <div className="p-5 rounded-2xl bg-[#0D152C] border border-indigo-200/18 shrink-0 w-full md:w-auto text-center space-y-3 shadow-xl">
            <div>
              <div className="text-caption text-slate-400 uppercase font-pixel">Giá Mở Khóa Demo</div>
              <div className="text-2xl font-black text-amber-400 font-pixel">
                {formatVnd(pkg.price)}
              </div>
            </div>

            {isOwned ? (
              <Link to={`/play/quests?tab=packages&pkg=${encodeURIComponent(pkg.id)}`} className="block">
                <Button variant="primary" fullWidth>
                  Tiếp Tục Cày Gói
                </Button>
              </Link>
            ) : isInCart ? (
              <Link to="/cart" className="block">
                <Button variant="secondary" fullWidth icon={<ShoppingBag className="w-4 h-4" />}>
                  Đã Có Trong Giỏ
                </Button>
              </Link>
            ) : (
              <Button
                variant="primary"
                fullWidth
                icon={<ShoppingBag className="w-4 h-4" />}
                onClick={handleAddToCart}
              >
                Mở Khóa Gói Demo
              </Button>
            )}

            <div className="text-caption text-slate-500 max-w-[200px] mx-auto">
              Nhiệm vụ đầu tiên luôn được thử MIỄN PHÍ!
            </div>
          </div>
        </div>
      </Card>

      {/* Audience & Learning Outcomes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card variant="surface" className="p-5 space-y-3">
          <h3 className="font-bold font-heading text-base text-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-violet-400" />
            <span>Gói Này Dành Cho Ai?</span>
          </h3>
          <p className="text-caption sm:text-body text-slate-300 leading-relaxed bg-[#0D152C]/70 p-3.5 rounded-xl border border-indigo-200/12">
            {pkg.audience}
          </p>
        </Card>

        <Card variant="surface" className="p-5 space-y-3">
          <h3 className="font-bold font-heading text-base text-slate-100 flex items-center gap-2">
            <Target className="w-4 h-4 text-cyan-400" />
            <span>Bạn Sẽ Đạt Được Gì?</span>
          </h3>
          <ul className="space-y-2 text-caption sm:text-body text-slate-300">
            {pkg.learningOutcomes.map((outcome, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <span>{outcome}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Questline Tasks Breakdown */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold font-heading text-slate-100 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <span>Lộ Trình Các Nhiệm Vụ Trong Gói</span>
          </h2>
          <span className="text-caption text-slate-400">
            {pkg.tasks.length} chặng thử thách
          </span>
        </div>

        <div className="space-y-3">
          {pkg.tasks.map((task, idx) => {
            const isTrial = idx === 0;
            return (
              <div
                key={task.id}
                className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  task.isBoss
                    ? 'bg-amber-950/20 border-amber-400/60 shadow-lg'
                    : 'bg-[#131D38]/80 border-indigo-200/15'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-caption font-bold text-slate-400 font-pixel">
                      #{idx + 1}
                    </span>
                    <span className="font-bold text-body text-slate-100">
                      {task.title}
                    </span>
                    <DifficultyBadge difficulty={task.difficulty} />
                    {isTrial && (
                      <span className="px-2 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40 text-caption font-bold font-pixel">
                        THỬ MIỄN PHÍ
                      </span>
                    )}
                    {task.isBoss && (
                      <span className="px-2 py-0.2 rounded bg-amber-950 text-amber-300 border border-amber-500/40 text-caption font-bold font-pixel">
                        BOSS DUNGEON
                      </span>
                    )}
                  </div>
                  <p className="text-caption text-slate-300 leading-relaxed">
                    {task.description}
                  </p>
                  <p className="text-caption text-amber-300/90 font-medium">
                    Điều kiện: {task.condition}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-caption font-bold font-pixel text-violet-300">
                    +{task.xp} XP
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Student Reviews */}
      <div className="space-y-4 pt-4 border-t border-slate-800">
        <h2 className="text-lg font-bold font-heading text-slate-100 flex items-center gap-2">
          <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
          <span>Cảm Nhận Từ Sinh Viên</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pkg.reviews.map((rev, idx) => {
            const avatarKey = `${pkg.id}-${idx}`;
            const avatarUrl = getReviewAvatarUrl(rev.avatar);
            const hasAvatarImage = Boolean(avatarUrl) && !failedAvatars[avatarKey];
            const initial = rev.author.trim().charAt(0).toUpperCase() || '?';
            const themeStyle = {
              '--card-color': pkg.color,
              '--card-accent': pkg.accentColor,
              '--card-rgb': hexToRgbString(pkg.accentColor),
            } as React.CSSProperties;

            return (
              <Card
                key={idx}
                variant="surface"
                className="p-4 space-y-3 themed-gradient-card-static"
                style={themeStyle}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {hasAvatarImage ? (
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxAvatar({
                            src: avatarUrl,
                            alt: `Ảnh đại diện của ${rev.author}`,
                          })
                        }
                        aria-label={`Phóng to ảnh đại diện của ${rev.author}`}
                        className="inline-flex items-center justify-center -m-1 p-1 rounded-full shrink-0 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-teal-300"
                      >
                        <span className="w-9 h-9 rounded-full overflow-hidden border border-indigo-200/35 bg-[#0D152C] flex items-center justify-center shadow-sm">
                          <img
                            src={avatarUrl}
                            alt={`Ảnh đại diện của ${rev.author}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                            onError={() =>
                              setFailedAvatars(prev => ({ ...prev, [avatarKey]: true }))
                            }
                          />
                        </span>
                      </button>
                    ) : (
                      <div
                        aria-hidden="true"
                        className="w-9 h-9 rounded-full shrink-0 border border-indigo-200/35 bg-[#0D152C] text-slate-200 font-bold text-caption flex items-center justify-center select-none"
                      >
                        {initial}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="font-bold text-caption sm:text-body text-slate-100 leading-tight truncate">
                        {rev.author}
                      </div>
                      <div className="text-[12px] text-slate-400 leading-snug">
                        {rev.role}
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex text-amber-400 items-center gap-0.5 shrink-0"
                    aria-label={`${rev.rating} trên 5 sao`}
                  >
                    {Array.from({ length: 5 }).map((_, i) => {
                      const diff = rev.rating - i;
                      if (diff >= 1) {
                        return <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />;
                      }
                      if (diff >= 0.5) {
                        return (
                          <span key={i} className="relative inline-flex w-3.5 h-3.5">
                            <Star className="w-3.5 h-3.5 text-slate-600/50" />
                            <StarHalf className="w-3.5 h-3.5 fill-amber-400 text-amber-400 absolute inset-0" />
                          </span>
                        );
                      }
                      return <Star key={i} className="w-3.5 h-3.5 text-slate-600/50" />;
                    })}
                  </div>
                </div>

                <p className="text-caption sm:text-body text-slate-300 italic leading-relaxed">
                  "{rev.comment}"
                </p>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Avatar Lightbox Overlay */}
      {lightboxAvatar &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lightboxAvatar.alt}
            onClick={() => setLightboxAvatar(null)}
            className="fixed inset-0 z-[2147483645] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                setLightboxAvatar(null);
              }}
              aria-label="Đóng ảnh đại diện"
              className="fixed top-[max(16px,env(safe-area-inset-top))] right-4 z-10 w-12 h-12 min-w-[48px] min-h-[48px] rounded-full bg-slate-900/90 hover:bg-slate-800 border border-white/25 text-white flex items-center justify-center shadow-xl cursor-pointer touch-manipulation"
            >
              <X className="w-6 h-6" />
            </button>

            <img
              src={lightboxAvatar.src}
              alt={lightboxAvatar.alt}
              referrerPolicy="no-referrer"
              onClick={e => e.stopPropagation()}
              className="max-w-[90vw] max-h-[85dvh] w-auto h-auto object-contain rounded-xl shadow-2xl border border-white/15 select-none"
            />
          </div>,
          document.body
        )}
    </div>
  );
};
