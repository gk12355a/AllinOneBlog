import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Play, Clock, Eye, Calendar, Tag, Share2, ArrowLeft,
  Layers, FileText, CheckCircle2, Bookmark, BookmarkCheck,
  ExternalLink, Sparkles, Check
} from 'lucide-react';
import { YoutubeIcon } from '../../components/SocialIcons';
import contentService from '../../services/contentService';
import userService from '../../services/userService';
import { useApp } from '../../contexts/AppContext';

export default function VideoDetail() {
  const { slug } = useParams();
  const { user, lang, t } = useApp();
  const [video, setVideo] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    setIsLoading(true);
    setIsPlaying(false);
    contentService.getVideo(slug)
      .then(res => {
        const vData = res?.data || res;
        setVideo(vData);
        // Tăng lượt xem video
        if (vData?.id) {
          contentService.incrementVideoView(vData.id).catch(() => {});
        }
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [slug]);

  // Extract YouTube ID
  const extractYouTubeId = (url) => {
    if (!url) return '';
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : '';
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto py-12 space-y-6 animate-pulse font-mono">
        <div className="aspect-video w-full rounded bg-zinc-200 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]" />
        <div className="h-8 bg-zinc-200 dark:bg-[#24283b] rounded w-3/4" />
        <div className="h-4 bg-zinc-200 dark:bg-[#24283b] rounded w-1/3" />
      </div>
    );
  }

  if (!video) {
    return (
      <div className="text-center py-20 space-y-4 font-mono border border-dashed border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#24283b] my-10">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-[#c0caf5]">
          <span className="text-rose-600 dark:text-[#f7768e] mr-2">[404]</span>
          {lang === 'vi' ? 'Video không tồn tại hoặc đã bị gỡ' : 'Video not found'}
        </h2>
        <Link to="/videos" className="text-blue-600 dark:text-[#7aa2f7] hover:underline text-xs font-bold inline-flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'vi' ? 'Quay lại danh sách video' : 'Back to video list'}</span>
        </Link>
      </div>
    );
  }

  const ytId = extractYouTubeId(video.video_url);

  return (
    <div className="max-w-5xl mx-auto py-8 space-y-8 animate-fade-in font-mono">
      {/* Navigation Top Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Link
          to="/videos"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
        >
          <span className="text-emerald-700 dark:text-[#9ece6a] font-bold">$</span>
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Tất cả video' : 'All videos'}</span>
        </Link>

        {video.series_info && (
          <Link
            to={`/series/${video.series_info.slug}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm text-xs font-bold bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40 hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>[{video.series_info.title}]</span>
          </Link>
        )}
      </div>

      {/* Video Player: High-Performance Facade (Terminal Frame) */}
      <div className="rounded overflow-hidden bg-black border border-zinc-300 dark:border-[#292e42]">
        <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center justify-between text-[11px] text-zinc-600 dark:text-[#828bb8]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 dark:bg-[#f7768e]" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 dark:bg-[#e0af68]" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-[#9ece6a]" />
            <span className="ml-1 truncate">$ mpv ~/videos/{slug}</span>
          </div>
          <span className="text-blue-700 dark:text-[#7aa2f7] font-bold shrink-0">[{video.duration || 'HD'}]</span>
        </div>

        <div className="relative aspect-video bg-black">
          {isPlaying && ytId ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0`}
              title={video.title}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div
              onClick={() => setIsPlaying(true)}
              className="relative w-full h-full cursor-pointer group"
            >
              <img
                src={video.thumbnail_url || (ytId ? `https://img.youtube.com/vi/${ytId}/maxresdefault.jpg` : 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=80')}
                alt={video.title}
                className="w-full h-full object-cover group-hover:opacity-90 transition-opacity duration-300"
              />
              {/* Dark Gradient Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-[#1a1b26]/90 via-[#1a1b26]/30 to-[#1a1b26]/20 transition-all" />

              {/* Centered Play Button */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-16 h-16 rounded bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] border border-white/25 flex items-center justify-center transition-colors">
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                </div>
              </div>

              {/* Bottom Meta Overlay */}
              <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-[#c0caf5] text-xs font-medium">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-sm bg-[#1a1b26]/90 border border-[#292e42]">
                    [{video.duration || 'Video'}]
                  </span>
                  <span className="px-2 py-0.5 rounded-sm bg-[#1a1b26]/90 border border-[#7aa2f7]/50 text-[#7aa2f7]">
                    [{video.category || 'Tech'}]
                  </span>
                </div>
                <span className="text-[#c0caf5] bg-[#1a1b26]/85 px-2.5 py-0.5 rounded-sm border border-[#292e42]">
                  {lang === 'vi' ? 'Nhấp để phát video' : 'Click to play'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Video Information Header */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-[#c0caf5] tracking-tight leading-snug">
            {video.title}
          </h1>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-white dark:bg-[#24283b] text-zinc-700 dark:text-[#c0caf5] border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
              title="Sao chép liên kết video"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#9ece6a]" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copied ? (lang === 'vi' ? 'Đã sao chép' : 'Copied!') : (lang === 'vi' ? 'Chia sẻ' : 'Share')}</span>
            </button>
            <a
              href={video.video_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold bg-rose-50 hover:bg-rose-100 dark:bg-[#f7768e]/15 dark:hover:bg-[#f7768e]/25 text-rose-700 dark:text-[#f7768e] border border-rose-300 dark:border-[#f7768e]/40 transition-colors"
            >
              <YoutubeIcon className="w-3.5 h-3.5" />
              <span>YouTube</span>
            </a>
          </div>
        </div>

        {/* Meta Stats Row */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600 dark:text-[#828bb8] pb-4 border-b border-dashed border-zinc-300 dark:border-[#292e42]">
          <span className="flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" />
            <span>{video.view_count || 1} {lang === 'vi' ? 'lượt xem' : 'views'}</span>
          </span>
          <span>|</span>
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>{video.duration || 'N/A'}</span>
          </span>
          <span>|</span>
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>{video.created_at ? new Date(video.created_at).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US') : ''}</span>
          </span>
          <span>|</span>
          <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase bg-zinc-100 dark:bg-[#24283b] text-zinc-800 dark:text-[#e0af68] border border-zinc-300 dark:border-[#292e42]">
            [{video.language === 'en' ? 'EN' : 'VI'}]
          </span>
        </div>
      </div>

      {/* Main Content Layout (Description + Chapters + Related) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (8 cols): Description & Chapters */}
        <div className="lg:col-span-8 space-y-6">
          {/* Description */}
          <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
            <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-[#828bb8]">
                {lang === 'vi' ? 'Mô tả nội dung' : 'Video Overview'}
              </h3>
            </div>
            <div className="p-5">
              <p className="text-xs sm:text-sm text-zinc-700 dark:text-[#c0caf5] leading-relaxed whitespace-pre-line">
                {video.description || (lang === 'vi' ? 'Chưa có mô tả chi tiết cho video này.' : 'No description provided.')}
              </p>
            </div>
          </div>

          {/* Chapters / Timeline */}
          {Array.isArray(video.chapters) && video.chapters.length > 0 && (
            <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
              <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-[#828bb8] flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                  <span>{lang === 'vi' ? 'Mục lục video (Chapters)' : 'Video Chapters'}</span>
                </h3>
              </div>
              <div className="p-4 space-y-1.5">
                {video.chapters.map((ch, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-2.5 rounded border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-zinc-50 dark:hover:bg-[#1a1b26] transition-colors cursor-pointer group"
                    onClick={() => {
                      setIsPlaying(true);
                    }}
                  >
                    <span className="px-2 py-0.5 rounded-sm text-xs font-bold bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40">
                      [{ch.time}]
                    </span>
                    <span className="text-xs sm:text-sm font-medium text-zinc-800 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors">
                      {ch.title}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column (4 cols): Related Post & Series Siblings */}
        <div className="lg:col-span-4 space-y-6">
          {/* Related Blog Post */}
          {video.related_post && (
            <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
              <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-[#7aa2f7] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Bài viết đi kèm' : 'Companion Article'}</span>
                </span>
              </div>

              <div className="p-4 space-y-3">
                {video.related_post.cover_image && (
                  <div className="h-28 rounded overflow-hidden bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42]">
                    <img src={video.related_post.cover_image} alt={video.related_post.title} className="w-full h-full object-cover" />
                  </div>
                )}

                <h4 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5] line-clamp-2">
                  {video.related_post.title}
                </h4>
                <p className="text-xs text-zinc-600 dark:text-[#828bb8] line-clamp-2">
                  {video.related_post.summary}
                </p>

                <Link
                  to={`/blog/${video.related_post.slug}`}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded text-xs font-bold bg-zinc-100 hover:bg-zinc-200 dark:bg-[#1a1b26] dark:hover:border-[#7aa2f7] text-zinc-800 dark:text-[#c0caf5] border border-zinc-300 dark:border-[#292e42] transition-colors"
                >
                  <span>$ {lang === 'vi' ? 'Đọc bài viết' : 'Read Article'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}

          {/* Sibling Videos in same Series */}
          {video.series_videos && video.series_videos.length > 0 && (
            <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
              <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-[#828bb8] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                  <span>{lang === 'vi' ? 'Video cùng Series' : 'Series Playlist'}</span>
                </span>
              </div>

              <div className="p-3 space-y-1.5">
                {video.series_videos.map((sv) => {
                  const isCurrent = sv.slug === video.slug || sv.id === video.id;
                  return (
                    <Link
                      key={sv.id}
                      to={`/videos/${sv.slug || sv.id}`}
                      className={`flex items-center justify-between p-2.5 rounded text-xs transition-colors border ${
                        isCurrent
                          ? 'bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] font-bold border-blue-300 dark:border-[#7aa2f7]/50'
                          : 'border-transparent text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-50 dark:hover:bg-[#1a1b26] hover:border-zinc-300 dark:hover:border-[#292e42]'
                      }`}
                    >
                      <span className="truncate pr-2">{sv.title}</span>
                      <span className="text-[11px] text-zinc-500 dark:text-[#828bb8] flex-shrink-0">[{sv.duration || 'Video'}]</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
