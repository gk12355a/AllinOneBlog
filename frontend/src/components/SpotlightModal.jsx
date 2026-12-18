import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FileText, FolderGit2, Video, Image, X } from 'lucide-react';
import api from '../services/api';
import { useApp } from '../contexts/AppContext';

export default function SpotlightModal() {
  const { isSpotlightOpen, setIsSpotlightOpen, t } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ posts: [], projects: [], videos: [], albums: [] });
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (isSpotlightOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setResults({ posts: [], projects: [], videos: [], albums: [] });
    }
  }, [isSpotlightOpen]);

  // Lắng nghe phím ESC để đóng modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isSpotlightOpen) {
        e.preventDefault();
        setIsSpotlightOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSpotlightOpen, setIsSpotlightOpen]);

  useEffect(() => {
    if (!query.trim()) {
      setResults({ posts: [], projects: [], videos: [], albums: [] });
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await api.get(`/search?q=${encodeURIComponent(query)}`);
        setResults(res?.data || res || { posts: [], projects: [], videos: [], albums: [] });
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  if (!isSpotlightOpen) return null;

  const handleSelect = (url) => {
    setIsSpotlightOpen(false);
    navigate(url);
  };

  const hasResults = results.posts.length > 0 || results.projects.length > 0 || results.videos.length > 0 || results.albums.length > 0;

  return (
    <div
      onClick={() => setIsSpotlightOpen(false)}
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/75 font-mono animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#7aa2f7]/60 rounded overflow-hidden flex flex-col"
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3 border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f]">
          <span className="text-emerald-700 dark:text-[#9ece6a] font-bold mr-2 select-none">&gt;</span>
          <Search className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7] mr-2.5 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm kiếm bài viết, dự án, video, album... (nhấn ESC để thoát)"
            className="flex-1 bg-transparent text-zinc-900 dark:text-[#c0caf5] placeholder-zinc-500 dark:placeholder-[#828bb8] outline-none text-sm font-mono"
          />
          <button
            onClick={() => setIsSpotlightOpen(false)}
            className="px-2 py-0.5 rounded-sm border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-[11px] font-bold text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] flex items-center gap-1 transition-colors shrink-0"
            aria-label="Close"
          >
            <X className="w-3.5 h-3.5" />
            <span>[ESC]</span>
          </button>
        </div>

        {/* Results Container */}
        <div className="max-h-96 overflow-y-auto p-3 sm:p-4 space-y-4 bg-white dark:bg-[#1a1b26]">
          {isLoading && (
            <div className="text-center py-6 text-zinc-500 dark:text-[#828bb8] text-xs">
              Đang tìm kiếm...
            </div>
          )}

          {!isLoading && query && !hasResults && (
            <div className="text-center py-8 text-zinc-500 dark:text-[#828bb8] text-xs">
              Không tìm thấy kết quả nào phù hợp với &quot;<span className="font-bold text-amber-700 dark:text-[#e0af68]">{query}</span>&quot;
            </div>
          )}

          {/* Posts */}
          {results.posts.length > 0 && (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-[#7aa2f7] px-2 mb-1.5 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" /> Bài Viết ({results.posts.length})
              </div>
              <div className="space-y-1">
                {results.posts.map(post => (
                  <button
                    key={post.id}
                    onClick={() => handleSelect(`/blog/${post.slug}`)}
                    className="w-full text-left px-3 py-2 rounded border border-transparent hover:border-zinc-300 dark:hover:border-[#7aa2f7]/50 hover:bg-zinc-50 dark:hover:bg-[#24283b] flex items-center justify-between group transition-colors"
                  >
                    <div>
                      <div className="font-semibold text-xs sm:text-sm text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors">
                        {post.title}
                      </div>
                      <div className="text-[11px] text-zinc-600 dark:text-[#828bb8] line-clamp-1 mt-0.5">
                        {post.excerpt}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Projects */}
          {results.projects.length > 0 && (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-[#9ece6a] px-2 mb-1.5 flex items-center gap-1.5">
                <FolderGit2 className="w-3.5 h-3.5" /> Dự Án ({results.projects.length})
              </div>
              <div className="space-y-1">
                {results.projects.map(proj => (
                  <button
                    key={proj.id}
                    onClick={() => handleSelect(`/#projects`)}
                    className="w-full text-left px-3 py-2 rounded border border-transparent hover:border-zinc-300 dark:hover:border-[#9ece6a]/50 hover:bg-zinc-50 dark:hover:bg-[#24283b] flex items-center justify-between group transition-colors"
                  >
                    <div>
                      <div className="font-semibold text-xs sm:text-sm text-zinc-900 dark:text-[#c0caf5] group-hover:text-emerald-700 dark:group-hover:text-[#9ece6a] transition-colors">
                        {proj.title}
                      </div>
                      <div className="text-[11px] text-zinc-600 dark:text-[#828bb8] line-clamp-1 mt-0.5">
                        {proj.description}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Videos */}
          {results.videos.length > 0 && (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-[#f7768e] px-2 mb-1.5 flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5" /> Videos ({results.videos.length})
              </div>
              <div className="space-y-1">
                {results.videos.map(v => (
                  <button
                    key={v.id}
                    onClick={() => handleSelect(`/videos`)}
                    className="w-full text-left px-3 py-2 rounded border border-transparent hover:border-zinc-300 dark:hover:border-[#f7768e]/50 hover:bg-zinc-50 dark:hover:bg-[#24283b] flex items-center justify-between group transition-colors"
                  >
                    <div className="font-semibold text-xs sm:text-sm text-zinc-900 dark:text-[#c0caf5] group-hover:text-rose-600 dark:group-hover:text-[#f7768e] transition-colors">
                      {v.title}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Albums */}
          {results.albums.length > 0 && (
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-purple-700 dark:text-[#bb9af7] px-2 mb-1.5 flex items-center gap-1.5">
                <Image className="w-3.5 h-3.5" /> Albums ({results.albums.length})
              </div>
              <div className="space-y-1">
                {results.albums.map(a => (
                  <button
                    key={a.id}
                    onClick={() => handleSelect(`/album/${a.slug}`)}
                    className="w-full text-left px-3 py-2 rounded border border-transparent hover:border-zinc-300 dark:hover:border-[#bb9af7]/50 hover:bg-zinc-50 dark:hover:bg-[#24283b] flex items-center justify-between group transition-colors"
                  >
                    <div className="font-semibold text-xs sm:text-sm text-zinc-900 dark:text-[#c0caf5] group-hover:text-purple-700 dark:group-hover:text-[#bb9af7] transition-colors">
                      {a.title}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-t border-zinc-300 dark:border-[#292e42] flex items-center justify-between text-[11px] text-zinc-600 dark:text-[#828bb8] gap-2 flex-wrap">
          <span>
            Nhấn <kbd className="px-1.5 py-0.5 bg-white dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] rounded-sm font-mono font-bold text-amber-700 dark:text-[#e0af68]">ESC</kbd> để đóng
          </span>
          <span>Hỗ trợ tìm kiếm theo từ khóa có dấu / không dấu</span>
        </div>
      </div>
    </div>
  );
}
