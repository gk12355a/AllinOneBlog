import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  X,
  ZoomIn,
  ZoomOut,
  Calendar,
  Camera,
  Share2,
  Download,
  Copy,
  ChevronLeft,
  ChevronRight,
  Check,
  Sparkles,
  ArrowUp,
  RotateCcw
} from 'lucide-react';
import { mediaApi } from '../../services/api';
import { useApp } from '../../contexts/AppContext';

export default function AlbumDetail() {
  const { slug } = useParams();
  const { t, currentLang } = useApp();
  const [album, setAlbum] = useState(null);
  const [loading, setLoading] = useState(true);

  // Lightbox & Google Drive-like Zoom & Pan state
  const [activePhotoIndex, setActivePhotoIndex] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(1); // 0.5x to 5x
  const [panPosition, setPanPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const viewportRef = useRef(null);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPhotoUrl, setCopiedPhotoUrl] = useState(false);

  useEffect(() => {
    setLoading(true);
    mediaApi.getAlbum(slug)
      .then(res => {
        const data = res?.data || res;
        if (data) {
          setAlbum(data);
        }
      })
      .catch(err => console.error(err))
      .finally(() => {
        setLoading(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
  }, [slug]);

  // Format date helper
  const formatAlbumDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const day = d.getDate();
    const year = d.getFullYear();
    if (currentLang === 'vi') {
      return `${day} Th${d.getMonth() + 1}, ${year}`;
    }
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${day} ${months[d.getMonth()]}, ${year}`;
  };

  const photos = album?.photos || [];
  const displayTitle = currentLang === 'en' ? (album?.title_en || album?.title) : album?.title;
  const displayDesc = currentLang === 'en' ? (album?.description_en || album?.description) : album?.description;

  // Reset zoom & pan back to original 1x centered
  const resetZoom = useCallback(() => {
    setZoomLevel(1);
    setPanPosition({ x: 0, y: 0 });
    setIsDragging(false);
  }, []);

  // Google Drive-like Mouse Wheel Zoom
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || activePhotoIndex === null) return;

    const onWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();

      // Scrolling UP (deltaY < 0) zooms in, Scrolling DOWN (deltaY > 0) zooms out
      const step = e.deltaY < 0 ? 0.2 : -0.2;
      setZoomLevel((prev) => {
        const next = Math.min(Math.max(parseFloat((prev + step).toFixed(2)), 0.5), 5);
        if (next <= 1) {
          setPanPosition({ x: 0, y: 0 });
        }
        return next;
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, [activePhotoIndex]);

  // Mouse Drag to Pan when zoomed in
  const handleMouseDown = (e) => {
    if (zoomLevel <= 1) return;
    if (e.button !== 0) return; // Left click only
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX - panPosition.x,
      y: e.clientY - panPosition.y
    };
  };

  const handleMouseMove = (e) => {
    if (!isDragging || zoomLevel <= 1) return;
    e.preventDefault();
    setPanPosition({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Double click toggles between 1x and 2.5x (like Google Drive)
  const handleDoubleClick = (e) => {
    e.preventDefault();
    if (zoomLevel > 1) {
      resetZoom();
    } else {
      setZoomLevel(2.5);
    }
  };

  // Lightbox Navigation Controls
  const handlePrevPhoto = useCallback(() => {
    if (activePhotoIndex === null || photos.length === 0) return;
    resetZoom();
    setActivePhotoIndex((prev) => (prev > 0 ? prev - 1 : photos.length - 1));
  }, [activePhotoIndex, photos.length, resetZoom]);

  const handleNextPhoto = useCallback(() => {
    if (activePhotoIndex === null || photos.length === 0) return;
    resetZoom();
    setActivePhotoIndex((prev) => (prev < photos.length - 1 ? prev + 1 : 0));
  }, [activePhotoIndex, photos.length, resetZoom]);

  const handleCloseLightbox = useCallback(() => {
    setActivePhotoIndex(null);
    resetZoom();
  }, [resetZoom]);

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (activePhotoIndex === null) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') handleCloseLightbox();
      if (e.key === 'ArrowLeft') handlePrevPhoto();
      if (e.key === 'ArrowRight') handleNextPhoto();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activePhotoIndex, handleCloseLightbox, handlePrevPhoto, handleNextPhoto]);

  // Share Album Link
  const handleShareAlbum = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: album?.title || 'Album',
          url: window.location.href
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      }
    } catch {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  // Copy current photo URL
  const handleCopyPhotoUrl = async (url) => {
    try {
      const fullUrl = url.startsWith('http') ? url : `${window.location.origin}${url}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopiedPhotoUrl(true);
      setTimeout(() => setCopiedPhotoUrl(false), 2000);
    } catch (e) {
      console.error('Failed to copy photo url:', e);
    }
  };

  // Scroll to top helper
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="py-24 text-center font-mono">
        <div className="inline-block animate-spin w-8 h-8 border-2 border-blue-600 dark:border-[#7aa2f7] border-t-transparent rounded-full mb-4"></div>
        <p className="text-xs font-medium text-zinc-500 dark:text-[#828bb8]">$ loading ~/albums/{slug}...</p>
      </div>
    );
  }

  if (!album) {
    return (
      <div className="py-20 text-center space-y-4 font-mono border border-dashed border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#24283b] my-10">
        <h2 className="text-xl font-bold text-zinc-800 dark:text-[#c0caf5]">
          <span className="text-rose-600 dark:text-[#f7768e] mr-2">[404]</span>
          {t('albums.empty')}
        </h2>
        <Link
          to="/albums"
          className="text-blue-600 dark:text-[#7aa2f7] hover:underline inline-flex items-center gap-2 text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" /> {t('albums.back_to_albums')}
        </Link>
      </div>
    );
  }

  const activePhoto = activePhotoIndex !== null ? photos[activePhotoIndex] : null;

  return (
    <div className="py-10 space-y-10 animate-fade-in font-mono">
      {/* 1. Header & Breadcrumb & Action bar */}
      <div className="space-y-6 border-b border-zinc-300 dark:border-[#292e42] pb-8">
        {/* Breadcrumb matching header margin */}
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-semibold">
          <nav className="flex items-center gap-2 text-zinc-500 dark:text-[#828bb8]">
            <span className="text-emerald-700 dark:text-[#9ece6a] font-bold">$</span>
            <Link
              to="/albums"
              className="hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors flex items-center gap-1.5"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{t('albums.back_to_albums')}</span>
            </Link>
            <span>/</span>
            <span className="text-zinc-900 dark:text-[#c0caf5] truncate max-w-xs sm:max-w-md">
              {displayTitle}
            </span>
          </nav>

          {/* Share Button */}
          <button
            type="button"
            onClick={handleShareAlbum}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] bg-white dark:bg-[#24283b] text-zinc-700 dark:text-[#c0caf5] text-xs font-bold transition-colors"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#9ece6a]" />
                <span className="text-emerald-700 dark:text-[#9ece6a]">{t('albums.share_copied')}</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                <span>{t('albums.share')}</span>
              </>
            )}
          </button>
        </div>

        {/* Title & Metadata Hero */}
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-zinc-100 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-xs">
            <span className="text-emerald-700 dark:text-[#9ece6a] font-bold">$</span>
            <span className="text-blue-700 dark:text-[#7aa2f7] font-semibold">feh ~/albums/{slug}/</span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-zinc-900 dark:text-[#c0caf5] leading-tight [text-wrap:balance]">
            {displayTitle}
          </h1>

          {displayDesc && (
            <p className="text-xs sm:text-base text-zinc-600 dark:text-[#828bb8] leading-relaxed [text-wrap:pretty]">
              {displayDesc}
            </p>
          )}

          {/* Metadata chips */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2 text-xs font-medium text-zinc-600 dark:text-[#828bb8]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-zinc-100 dark:bg-[#24283b] text-zinc-700 dark:text-[#c0caf5] border border-zinc-300 dark:border-[#292e42]">
              <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
              <span>[{formatAlbumDate(album.event_date || album.created_at)}]</span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-zinc-100 dark:bg-[#24283b] text-zinc-700 dark:text-[#c0caf5] border border-zinc-300 dark:border-[#292e42]">
              <Camera className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
              <span>[{photos.length} {t('albums.photos_count')}]</span>
            </span>

            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-[#828bb8]">
              <Sparkles className="w-3 h-3 text-amber-600 dark:text-[#e0af68]" />
              <span>Nhấp vào bất kỳ ảnh nào để xem toàn màn hình</span>
            </span>
          </div>
        </div>
      </div>

      {/* 2. Photo Grid */}
      {photos.length === 0 ? (
        <div className="text-center py-20 px-4 border border-dashed border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#24283b]">
          <Camera className="w-10 h-10 mx-auto text-zinc-400 dark:text-[#828bb8] stroke-1 mb-2" />
          <p className="text-zinc-700 dark:text-[#c0caf5] font-bold text-sm">
            <span className="text-amber-700 dark:text-[#e0af68] mr-1.5">[empty]</span>
            {t('albums.empty')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {photos.map((photo, idx) => {
            const photoUrl = photo.photo_url || photo.url;
            return (
              <div
                key={photo.id || idx}
                onClick={() => {
                  setActivePhotoIndex(idx);
                  resetZoom();
                }}
                className="aspect-square group relative cursor-pointer overflow-hidden rounded bg-zinc-100 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
              >
                <img
                  src={photoUrl}
                  alt={photo.caption || `${displayTitle} - ${idx + 1}`}
                  loading="lazy"
                  className="w-full h-full object-cover block group-hover:opacity-90 transition-opacity duration-300"
                />

                {/* Hover overlay với caption và icon zoom */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#1a1b26]/90 via-[#1a1b26]/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-between p-3.5 text-[#c0caf5]">
                  {/* Góc trên: badge số thứ tự */}
                  <div className="flex justify-end">
                    <span className="px-2 py-0.5 rounded-sm bg-[#1a1b26]/90 text-[11px] font-bold text-[#c0caf5] border border-[#292e42]">
                      [{idx + 1} / {photos.length}]
                    </span>
                  </div>

                  {/* Góc dưới: caption và zoom icon */}
                  <div className="space-y-1.5">
                    {photo.caption && (
                      <p className="text-xs font-medium line-clamp-2">
                        {photo.caption}
                      </p>
                    )}
                    <div className="flex items-center justify-between text-xs text-[#c0caf5] pt-1.5 border-t border-dashed border-[#292e42]">
                      <span className="text-[11px]">$ view --fullscreen</span>
                      <ZoomIn className="w-4 h-4 text-[#7aa2f7]" />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. Bottom Navigation: Album trước / sau & Về danh sách */}
      <div className="pt-8 border-t border-dashed border-zinc-300 dark:border-[#292e42] space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-center">
          {/* Cột trái: Album trước */}
          <div>
            {album.prev_album ? (
              <Link
                to={`/album/${album.prev_album.slug}`}
                className="group flex items-center gap-3 p-4 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
              >
                <div className="w-9 h-9 rounded bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] flex items-center justify-center text-zinc-500 dark:text-[#828bb8] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] shrink-0">
                  <ArrowLeft className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-zinc-500 dark:text-[#828bb8] uppercase tracking-wider">
                    {t('albums.prev_album')}
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-[#c0caf5] truncate group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors">
                    {currentLang === 'en' ? (album.prev_album.title_en || album.prev_album.title) : album.prev_album.title}
                  </p>
                </div>
              </Link>
            ) : (
              <div className="hidden sm:block" />
            )}
          </div>

          {/* Cột giữa: Nút Về danh sách Albums & Lên đầu trang */}
          <div className="flex items-center justify-center gap-2.5">
            <Link
              to="/albums"
              className="px-4 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-xs font-bold text-zinc-700 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
            >
              {t('albums.all_albums')}
            </Link>
            <button
              type="button"
              onClick={scrollToTop}
              className="p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-zinc-500 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
              title="Lên đầu trang"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>

          {/* Cột phải: Album sau */}
          <div>
            {album.next_album ? (
              <Link
                to={`/album/${album.next_album.slug}`}
                className="group flex items-center justify-between gap-3 p-4 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors text-right"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-zinc-500 dark:text-[#828bb8] uppercase tracking-wider">
                    {t('albums.next_album')}
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-[#c0caf5] truncate group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors">
                    {currentLang === 'en' ? (album.next_album.title_en || album.next_album.title) : album.next_album.title}
                  </p>
                </div>
                <div className="w-9 h-9 rounded bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] flex items-center justify-center text-zinc-500 dark:text-[#828bb8] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] shrink-0">
                  <ArrowRight className="w-4 h-4" />
                </div>
              </Link>
            ) : (
              <div className="hidden sm:block" />
            )}
          </div>
        </div>
      </div>

      {/* 4. LIGHTBOX TOÀN MÀN HÌNH CHUYÊN NGHIỆP */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-[#1a1b26]/95 flex flex-col justify-between animate-fade-in select-none font-mono"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseLightbox();
          }}
        >
          {/* Header Lightbox */}
          <div className="p-3 sm:px-6 flex items-center justify-between text-[#c0caf5] bg-[#1e202f] border-b border-[#292e42] z-10">
            {/* Vị trí ảnh & Tên ảnh */}
            <div className="flex items-center gap-3 min-w-0">
              <span className="px-2.5 py-0.5 rounded-sm bg-[#1a1b26] border border-[#292e42] text-xs font-bold text-[#7aa2f7] shrink-0">
                [{activePhotoIndex + 1} / {photos.length}]
              </span>
              <span className="text-xs text-[#828bb8] truncate hidden sm:inline max-w-sm">
                {activePhoto.caption || displayTitle}
              </span>
            </div>

            {/* Các nút công cụ Zoom & Hành động */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Nút Thu nhỏ (-) */}
              <button
                type="button"
                onClick={() => {
                  setZoomLevel((prev) => {
                    const next = Math.max(parseFloat((prev - 0.25).toFixed(2)), 0.5);
                    if (next <= 1) setPanPosition({ x: 0, y: 0 });
                    return next;
                  });
                }}
                disabled={zoomLevel <= 0.5}
                className="p-2 rounded bg-[#1a1b26] border border-[#292e42] hover:border-[#7aa2f7] text-[#c0caf5] transition-colors disabled:opacity-40"
                title="Thu nhỏ (-)"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              {/* Badge % Zoom hiển thị tỷ lệ phóng to (Click để Reset về 100%) */}
              <button
                type="button"
                onClick={resetZoom}
                className="px-2.5 py-1 text-xs font-bold rounded bg-[#1a1b26] border border-[#292e42] hover:border-[#7aa2f7] text-[#e0af68] transition-colors"
                title="Nhấp để đặt lại 100%"
              >
                {Math.round(zoomLevel * 100)}%
              </button>

              {/* Nút Phóng to (+) */}
              <button
                type="button"
                onClick={() => {
                  setZoomLevel((prev) => Math.min(parseFloat((prev + 0.25).toFixed(2)), 5));
                }}
                disabled={zoomLevel >= 5}
                className="p-2 rounded bg-[#1a1b26] border border-[#292e42] hover:border-[#7aa2f7] text-[#c0caf5] transition-colors disabled:opacity-40"
                title="Phóng to (+)"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              {/* Nút Reset Zoom nếu đang phóng to */}
              {zoomLevel !== 1 && (
                <button
                  type="button"
                  onClick={resetZoom}
                  className="p-2 rounded bg-[#7aa2f7] text-[#1a1b26] font-bold transition-colors animate-fade-in"
                  title="Đặt lại kích thước gốc (100%)"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}

              <div className="w-px h-5 bg-[#292e42] mx-1 hidden sm:block" />

              {/* Nút Tải ảnh */}
              <a
                href={activePhoto.photo_url || activePhoto.url}
                target="_blank"
                rel="noreferrer"
                download
                className="p-2 rounded bg-[#1a1b26] border border-[#292e42] hover:border-[#7aa2f7] text-[#c0caf5] transition-colors"
                title={t('albums.download') || 'Tải ảnh'}
              >
                <Download className="w-4 h-4" />
              </a>

              {/* Nút Copy URL ảnh */}
              <button
                type="button"
                onClick={() => handleCopyPhotoUrl(activePhoto.photo_url || activePhoto.url)}
                className="p-2 rounded bg-[#1a1b26] border border-[#292e42] hover:border-[#7aa2f7] text-[#c0caf5] transition-colors"
                title="Sao chép link ảnh"
              >
                {copiedPhotoUrl ? <Check className="w-4 h-4 text-[#9ece6a]" /> : <Copy className="w-4 h-4" />}
              </button>

              {/* Nút Đóng */}
              <button
                type="button"
                onClick={handleCloseLightbox}
                className="p-2 rounded bg-[#1a1b26] border border-[#292e42] hover:border-[#f7768e] hover:text-[#f7768e] text-[#c0caf5] transition-colors ml-1"
                title="Đóng (Esc)"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Vùng ảnh chính: Hỗ trợ Scroll chuột phóng to/thu nhỏ như Google Drive & Kéo thả di chuyển */}
          <div
            ref={viewportRef}
            className="relative flex-1 flex items-center justify-center p-2 sm:p-4 overflow-hidden select-none"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            {/* Nút Previous */}
            {photos.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrevPhoto();
                }}
                className="absolute left-3 sm:left-6 z-20 p-2.5 rounded bg-[#24283b]/90 hover:border-[#7aa2f7] text-[#c0caf5] hover:text-[#7aa2f7] border border-[#292e42] transition-colors"
                title="Ảnh trước (Mũi tên trái)"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            {/* Container hiển thị ảnh có transform zoom & pan */}
            <div
              className={`relative max-w-full max-h-full flex items-center justify-center ${
                zoomLevel > 1
                  ? isDragging
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : 'cursor-zoom-in'
              }`}
              onDoubleClick={handleDoubleClick}
              style={{
                transform: `translate(${panPosition.x}px, ${panPosition.y}px) scale(${zoomLevel})`,
                transition: isDragging ? 'none' : 'transform 0.15s cubic-bezier(0.2, 0, 0, 1)'
              }}
            >
              <img
                src={activePhoto.photo_url || activePhoto.url}
                alt={activePhoto.caption || ''}
                draggable={false}
                className="max-w-[90vw] max-h-[75vh] object-contain rounded border border-[#292e42] pointer-events-none"
              />
            </div>

            {/* Nút Next */}
            {photos.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNextPhoto();
                }}
                className="absolute right-3 sm:right-6 z-20 p-2.5 rounded bg-[#24283b]/90 hover:border-[#7aa2f7] text-[#c0caf5] hover:text-[#7aa2f7] border border-[#292e42] transition-colors"
                title="Ảnh tiếp theo (Mũi tên phải)"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Footer Lightbox: Chú thích ảnh & Hướng dẫn cử chỉ tiện lợi */}
          <div className="p-3 sm:px-6 bg-[#1e202f] border-t border-[#292e42] flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left z-10">
            <div className="min-w-0 flex-1">
              {activePhoto.caption ? (
                <p className="text-xs sm:text-sm font-medium text-[#c0caf5] max-w-2xl truncate">
                  {activePhoto.caption}
                </p>
              ) : (
                <p className="text-xs text-[#828bb8] italic">
                  {displayTitle}
                </p>
              )}
            </div>

            <div className="text-[11px] text-[#828bb8] hidden md:flex items-center gap-3">
              <span className="text-[#7aa2f7] font-semibold">Cuộn chuột để zoom</span>
              <span>|</span>
              <span>Kéo để di chuyển</span>
              <span>|</span>
              <span>Nhấp đúp: 2.5x</span>
              <span>|</span>
              <span>← / → : Chuyển ảnh</span>
              <span>|</span>
              <span>Esc : Đóng</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
