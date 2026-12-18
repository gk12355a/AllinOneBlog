import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Play, Clock, Eye, Calendar, Tag, Search,
  Video as VideoIcon, Sparkles, Filter, Layers, ArrowRight
} from 'lucide-react';
import contentService from '../../services/contentService';
import { useApp } from '../../contexts/AppContext';

export default function Videos() {
  const { lang, t } = useApp();
  const [videos, setVideos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'views'

  useEffect(() => {
    setIsLoading(true);
    contentService.getVideos()
      .then(res => {
        const data = res?.data || res;
        setVideos(Array.isArray(data) ? data : (data?.items || []));
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  // Extract YouTube ID
  const extractYouTubeId = (url) => {
    if (!url) return '';
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : '';
  };

  // Distinct categories
  const categories = ['all', ...Array.from(new Set(videos.map(v => v.category).filter(Boolean)))];

  // Filtering & Sorting
  const filteredVideos = videos
    .filter(v => {
      const matchSearch = v.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          v.description?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchCat = selectedCategory === 'all' || v.category === selectedCategory;
      return matchSearch && matchCat;
    })
    .sort((a, b) => {
      if (sortBy === 'views') {
        return (b.view_count || 0) - (a.view_count || 0);
      }
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });

  // Featured Hero Video (First video or first with featured=true)
  const featuredVideo = filteredVideos.length > 0 ? (filteredVideos.find(v => v.featured) || filteredVideos[0]) : null;
  const gridVideos = filteredVideos.filter(v => !featuredVideo || v.id !== featuredVideo.id);

  return (
    <div className="py-10 pb-16 max-w-6xl mx-auto space-y-8 animate-fade-in font-mono">
      {/* Terminal Header */}
      <div className="space-y-2 border-b border-zinc-300 dark:border-[#292e42] pb-6">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-zinc-100 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-xs">
          <span className="text-emerald-700 dark:text-[#9ece6a] font-bold">$</span>
          <span className="text-blue-700 dark:text-[#7aa2f7] font-semibold">ls -la ~/videos/</span>
          <span className="text-zinc-500 dark:text-[#828bb8]">[{filteredVideos.length}]</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-[#c0caf5]">
          {lang === 'vi' ? 'Video Showcase' : 'Video Showcase'}
        </h1>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] max-w-2xl leading-relaxed">
          {lang === 'vi'
            ? 'Kho lưu trữ video hướng dẫn kỹ thuật, kiến trúc hệ thống, DevOps và chia sẻ kinh nghiệm thực chiến.'
            : 'Curated technical tutorials, system architecture deep-dives, DevOps, and software engineering videos.'}
        </p>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-[#24283b] p-3.5 rounded border border-zinc-300 dark:border-[#292e42]">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={lang === 'vi' ? 'Tìm kiếm video theo tiêu đề, từ khóa...' : 'Search videos...'}
            className="w-full pl-9 pr-3 py-2 rounded text-xs bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/70 focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 rounded text-xs bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] cursor-pointer"
          >
            {categories.map(cat => (
              <option key={cat} value={cat}>
                {cat === 'all' ? (lang === 'vi' ? 'Tất cả chủ đề' : 'All categories') : cat}
              </option>
            ))}
          </select>

          {/* Sort By */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 rounded text-xs bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] cursor-pointer"
          >
            <option value="newest">{lang === 'vi' ? 'Mới nhất' : 'Newest'}</option>
            <option value="views">{lang === 'vi' ? 'Xem nhiều nhất' : 'Most Viewed'}</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-6">
          <div className="h-80 rounded bg-zinc-200 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] animate-pulse" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-64 rounded bg-zinc-200 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] animate-pulse" />
            ))}
          </div>
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="text-center py-16 text-zinc-500 dark:text-[#828bb8] space-y-3 border border-dashed border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#24283b]">
          <VideoIcon className="w-10 h-10 mx-auto stroke-1 text-zinc-400 dark:text-[#828bb8]" />
          <p className="text-xs sm:text-sm font-bold text-zinc-800 dark:text-[#c0caf5]">
            <span className="text-amber-700 dark:text-[#e0af68] mr-1.5">[empty]</span>
            {lang === 'vi' ? 'Không có video nào phù hợp.' : 'No videos found.'}
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Featured Hero Card */}
          {featuredVideo && (
            <Link
              to={`/videos/${featuredVideo.slug || featuredVideo.id}`}
              className="group block rounded overflow-hidden bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
            >
              <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center justify-between text-[11px] text-zinc-600 dark:text-[#828bb8]">
                <span className="font-bold text-blue-700 dark:text-[#7aa2f7]">
                  [featured] {featuredVideo.category || 'Tech'}
                </span>
                <span>{featuredVideo.duration || 'stream'}</span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 items-center">
                {/* Thumbnail Col (7 cols) */}
                <div className="lg:col-span-7 relative aspect-video overflow-hidden bg-zinc-950 border-b lg:border-b-0 lg:border-r border-zinc-300 dark:border-[#292e42]">
                  <img
                    src={featuredVideo.thumbnail_url || (extractYouTubeId(featuredVideo.video_url) ? `https://img.youtube.com/vi/${extractYouTubeId(featuredVideo.video_url)}/maxresdefault.jpg` : 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1000&q=80')}
                    alt={featuredVideo.title}
                    className="w-full h-full object-cover group-hover:opacity-90 transition-opacity duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1a1b26]/70 via-transparent to-transparent" />

                  {/* Play Icon Overlay */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-14 h-14 rounded bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] border border-white/20 flex items-center justify-center transition-colors">
                      <Play className="w-6 h-6 fill-current ml-0.5" />
                    </div>
                  </div>

                  {/* Duration Badge */}
                  {featuredVideo.duration && (
                    <span className="absolute bottom-3 right-3 px-2 py-0.5 rounded-sm text-xs font-bold bg-[#1a1b26]/90 text-[#c0caf5] border border-[#292e42]">
                      [{featuredVideo.duration}]
                    </span>
                  )}
                </div>

                {/* Info Col (5 cols) */}
                <div className="lg:col-span-5 p-6 sm:p-8 space-y-4">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40">
                      <Sparkles className="w-3 h-3" />
                      <span>[{lang === 'vi' ? 'Video Nổi Bật' : 'Featured Video'}]</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-zinc-100 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#bb9af7] border border-zinc-300 dark:border-[#292e42]">
                      [{featuredVideo.category || 'Tech'}]
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors leading-snug">
                    {featuredVideo.title}
                  </h2>

                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] line-clamp-3 leading-relaxed">
                    {featuredVideo.description}
                  </p>

                  <div className="pt-3 flex items-center justify-between text-xs text-zinc-500 dark:text-[#828bb8] border-t border-dashed border-zinc-300 dark:border-[#292e42]">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5" /> {featuredVideo.view_count || 1}
                      </span>
                      <span>|</span>
                      <span>{featuredVideo.created_at ? new Date(featuredVideo.created_at).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US') : ''}</span>
                    </div>

                    <span className="inline-flex items-center gap-1 text-blue-600 dark:text-[#7aa2f7] font-bold">
                      <span>$ {lang === 'vi' ? 'Xem ngay' : 'Watch now'}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          )}

          {/* Grid for Remaining Videos (3 Columns) */}
          {gridVideos.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
              {gridVideos.map((v) => {
                const ytId = extractYouTubeId(v.video_url);
                return (
                  <Link
                    key={v.id}
                    to={`/videos/${v.slug || v.id}`}
                    className="group flex flex-col rounded overflow-hidden bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
                  >
                    {/* Thumbnail */}
                    <div className="relative aspect-video overflow-hidden bg-zinc-950 border-b border-zinc-300 dark:border-[#292e42]">
                      <img
                        src={v.thumbnail_url || (ytId ? `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg` : 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=600&q=80')}
                        alt={v.title}
                        className="w-full h-full object-cover group-hover:opacity-90 transition-opacity duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#1a1b26]/70 via-transparent to-transparent" />

                      {/* Play hover overlay */}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="w-11 h-11 rounded bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] flex items-center justify-center border border-white/20">
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        </div>
                      </div>

                      {/* Duration */}
                      {v.duration && (
                        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-sm text-[10px] font-bold bg-[#1a1b26]/90 text-[#c0caf5] border border-[#292e42]">
                          [{v.duration}]
                        </span>
                      )}

                      {/* Category Badge */}
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-sm text-[10px] font-bold bg-[#1a1b26]/90 text-[#bb9af7] border border-[#292e42]">
                        [{v.category || 'Tech'}]
                      </span>
                    </div>

                    {/* Content */}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <h3 className="font-bold text-sm text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors line-clamp-2">
                          {v.title}
                        </h3>
                        <p className="text-xs text-zinc-600 dark:text-[#828bb8] line-clamp-2 mt-1">
                          {v.description}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex items-center justify-between text-[11px] text-zinc-500 dark:text-[#828bb8]">
                        <span className="flex items-center gap-1">
                          <Eye className="w-3 h-3" /> {v.view_count || 1}
                        </span>
                        <span>{v.created_at ? new Date(v.created_at).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US') : ''}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
