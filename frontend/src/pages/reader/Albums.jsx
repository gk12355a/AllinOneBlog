import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Image as ImageIcon, Camera, Calendar, ArrowRight, Search, Sparkles } from 'lucide-react';
import api from '../../services/api';
import { useApp } from '../../contexts/AppContext';

export default function Albums() {
  const { t, currentLang } = useApp();
  const [albums, setAlbums] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    api.get('/albums')
      .then(res => {
        const data = res?.data || res;
        setAlbums(Array.isArray(data) ? data : []);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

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

  const getTitle = (a) => (currentLang === 'en' ? (a?.title_en || a?.title) : a?.title);
  const getDesc = (a) => (currentLang === 'en' ? (a?.description_en || a?.description) : a?.description);

  const filteredAlbums = useMemo(() => {
    if (!searchQuery.trim()) return albums;
    const q = searchQuery.toLowerCase().trim();
    return albums.filter(a =>
      a.title?.toLowerCase().includes(q) ||
      a.title_en?.toLowerCase().includes(q) ||
      a.description?.toLowerCase().includes(q) ||
      a.description_en?.toLowerCase().includes(q)
    );
  }, [albums, searchQuery]);

  return (
    <div className="py-10 space-y-8 animate-fade-in min-h-[65vh] font-mono">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-300 dark:border-[#292e42] pb-6">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-zinc-100 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-xs">
            <span className="text-emerald-700 dark:text-[#9ece6a] font-bold">$</span>
            <span className="text-blue-700 dark:text-[#7aa2f7] font-semibold">ls -la ~/albums/</span>
            <span className="text-zinc-500 dark:text-[#828bb8]">[{filteredAlbums.length}]</span>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-[11px] font-bold bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40">
              <Camera className="w-3 h-3" />
              <span>[{t('albums.title')}]</span>
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-zinc-900 dark:text-[#c0caf5] tracking-tight [text-wrap:balance]">
            {t('albums.title')}
          </h1>
          <p className="text-zinc-600 dark:text-[#828bb8] text-xs sm:text-sm leading-relaxed">
            {t('albums.subtitle')}
          </p>
        </div>

        {/* Search bar */}
        {albums.length > 0 && (
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('albums.search_placeholder') || 'Tìm kiếm album...'}
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/70 focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] transition-colors"
            />
          </div>
        )}
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] overflow-hidden animate-pulse">
              <div className="h-64 bg-zinc-200 dark:bg-[#1e202f]"></div>
              <div className="p-6 space-y-3">
                <div className="h-4 w-28 bg-zinc-200 dark:bg-[#1e202f] rounded"></div>
                <div className="h-6 w-3/4 bg-zinc-200 dark:bg-[#1e202f] rounded"></div>
                <div className="h-4 w-full bg-zinc-200 dark:bg-[#1e202f] rounded"></div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredAlbums.length === 0 ? (
        <div className="text-center py-20 px-4 border border-dashed border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#24283b]">
          <ImageIcon className="w-12 h-12 mx-auto text-zinc-400 dark:text-[#828bb8] stroke-1 mb-3" />
          <h3 className="text-base font-bold text-zinc-800 dark:text-[#c0caf5]">
            <span className="text-amber-700 dark:text-[#e0af68] mr-1.5">[empty]</span>
            {t('albums.empty')}
          </h3>
          <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-1 max-w-sm mx-auto">
            {searchQuery ? 'Thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc.' : 'Các bộ ảnh sự kiện và đời sống sẽ sớm được cập nhật.'}
          </p>
        </div>
      ) : filteredAlbums.length === 1 && !searchQuery ? (
        /* FEATURED HERO CARD KHI CHỈ CÓ 1 ALBUM */
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-[#7aa2f7]">
            <Sparkles className="w-4 h-4" />
            <span>[{t('albums.featured')}]</span>
          </div>

          {filteredAlbums.map((album) => {
            const previewPhotos = album.preview_photos || [];
            return (
              <Link
                key={album.id}
                to={`/album/${album.slug}`}
                className="group relative rounded overflow-hidden bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors grid grid-cols-1 lg:grid-cols-12 gap-0"
              >
                {/* Cột ảnh lớn bên trái */}
                <div className="lg:col-span-7 relative h-72 sm:h-96 lg:h-[420px] overflow-hidden bg-zinc-900 border-b lg:border-b-0 lg:border-r border-zinc-300 dark:border-[#292e42]">
                  <img
                    src={album.cover_image || 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1200&q=80'}
                    alt={getTitle(album)}
                    className="w-full h-full object-cover group-hover:opacity-90 transition-opacity duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1a1b26]/90 via-[#1a1b26]/30 to-transparent pointer-events-none" />

                  {/* Badge số ảnh */}
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-sm bg-[#1a1b26]/90 text-[#c0caf5] text-xs font-bold flex items-center gap-1.5 border border-[#292e42]">
                    <Camera className="w-3.5 h-3.5 text-[#7aa2f7]" />
                    <span>[{album.photo_count} {t('albums.photos_count')}]</span>
                  </div>

                  {/* Thumbnail xếp chồng góc dưới */}
                  {previewPhotos.length > 0 && (
                    <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
                      {previewPhotos.slice(0, 3).map((pUrl, idx) => (
                        <div
                          key={idx}
                          className="w-11 h-11 rounded overflow-hidden border border-[#7aa2f7]/60 bg-zinc-900"
                        >
                          <img src={pUrl} alt="" className="w-full h-full object-cover" />
                        </div>
                      ))}
                      {album.photo_count > 3 && (
                        <div className="w-11 h-11 rounded bg-[#1a1b26]/90 text-[#c0caf5] text-[11px] font-bold flex items-center justify-center border border-[#292e42]">
                          +{album.photo_count - 3}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Cột thông tin chi tiết bên phải */}
                <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-[#828bb8]">
                      <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                      <span>{formatAlbumDate(album.event_date || album.created_at)}</span>
                    </div>

                    <h2
                      title={getTitle(album)}
                      className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors line-clamp-2 [text-wrap:balance]"
                    >
                      {getTitle(album)}
                    </h2>

                    <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] leading-relaxed line-clamp-4">
                      {getDesc(album) || (currentLang === 'en' ? 'Explore the full high-quality photo collection with a fullscreen slideshow.' : 'Khám phá trọn vẹn bộ ảnh chi tiết với chất lượng cao và giao diện trình chiếu toàn màn hình.')}
                    </p>
                  </div>

                  <div className="pt-5 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex items-center justify-between gap-2">
                    <span className="text-xs text-zinc-500 dark:text-[#828bb8]">
                      Chế độ xem tương tác &amp; Lightbox
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-[#7aa2f7]">
                      <span>$ {t('albums.explore')}</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        /* LƯỚI CARD KHI CÓ TỪ 2 ALBUM TRỞ LÊN */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAlbums.map((album) => {
            const previewPhotos = album.preview_photos || [];
            return (
              <Link
                key={album.id}
                to={`/album/${album.slug}`}
                className="group rounded overflow-hidden bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors flex flex-col"
              >
                {/* Khối ảnh bìa */}
                <div className="h-56 sm:h-60 overflow-hidden bg-zinc-900 relative border-b border-zinc-300 dark:border-[#292e42]">
                  <img
                    src={album.cover_image || 'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=800&q=80'}
                    alt={getTitle(album)}
                    className="w-full h-full object-cover group-hover:opacity-90 transition-opacity duration-300"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1a1b26]/85 via-[#1a1b26]/20 to-transparent pointer-events-none" />

                  {/* Badge số ảnh */}
                  <span className="absolute top-3 right-3 px-2 py-0.5 rounded-sm bg-[#1a1b26]/90 text-[#c0caf5] text-[11px] font-bold flex items-center gap-1.5 border border-[#292e42]">
                    <Camera className="w-3 h-3 text-[#7aa2f7]" />
                    <span>[{album.photo_count} {t('albums.photos_count')}]</span>
                  </span>

                  {/* Preview thumbnails nhỏ ở chân ảnh bìa */}
                  {previewPhotos.length > 1 && (
                    <div className="absolute bottom-3 left-3 flex items-center gap-1">
                      {previewPhotos.slice(0, 3).map((pUrl, idx) => (
                        <div
                          key={idx}
                          className="w-8 h-8 rounded-sm overflow-hidden border border-[#292e42] bg-zinc-800"
                        >
                          <img src={pUrl} alt="" className="w-full h-full object-cover" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Nội dung card */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="text-[11px] text-zinc-500 dark:text-[#828bb8] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                      <span>{formatAlbumDate(album.event_date || album.created_at)}</span>
                    </div>

                    <h3
                      title={getTitle(album)}
                      className="font-bold text-base text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors line-clamp-2 leading-snug [text-wrap:balance]"
                    >
                      {getTitle(album)}
                    </h3>

                    <p className="text-xs text-zinc-600 dark:text-[#828bb8] line-clamp-2 leading-relaxed">
                      {getDesc(album) || (currentLang === 'en' ? 'A collection of photos capturing authentic moments.' : 'Bộ sưu tập hình ảnh ghi lại các khoảnh khắc chân thực.')}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex items-center justify-between text-xs font-bold text-blue-600 dark:text-[#7aa2f7]">
                    <span>$ {t('albums.explore')}</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
