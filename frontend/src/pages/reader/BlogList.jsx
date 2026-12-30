import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Clock, Tag, Eye, Search, Sparkles, Calendar, ChevronDown, ChevronUp, ArrowRight, Pin } from 'lucide-react';
import api from '../../services/api';
import { useApp } from '../../contexts/AppContext';
import useSEO from '../../hooks/useSEO';
import Pagination from '../../components/common/Pagination';

export default function BlogList() {
  const { lang, t } = useApp();

  useSEO({
    title: lang === 'vi' ? 'Bài viết' : 'Blog',
    description: lang === 'vi'
      ? 'Tổng hợp bài viết chuyên sâu về lập trình, DevOps, Kubernetes và công nghệ.'
      : 'In-depth articles on software engineering, DevOps, Kubernetes, and technology.'
  });
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState([]);
  const [tags, setTags] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAllTags, setShowAllTags] = useState(false);
  const [pagination, setPagination] = useState({
    page: 1,
    pages: 1,
    total: 0
  });

  const currentTag = (searchParams.get('tag') || '').toLowerCase();
  const currentLangFilter = searchParams.get('lang') || 'all'; // 'all', 'vi', 'en'
  const currentSort = searchParams.get('sort') || 'newest'; // 'newest', 'popular'
  const currentPage = parseInt(searchParams.get('page') || '1', 10);
  const [searchKeyword, setSearchKeyword] = useState('');

  useEffect(() => {
    // Lấy danh sách tags đã chuẩn hóa
    api.get('/tags').then((res) => {
      const data = res?.data || res;
      setTags(Array.isArray(data) ? data : []);
    }).catch(console.error);
  }, []);

  useEffect(() => {
    setIsLoading(true);
    const params = new URLSearchParams({
      page: currentPage,
      limit: 6, // 6 bài viết mỗi trang
      sort: currentSort
    });

    if (currentLangFilter && currentLangFilter !== 'all') {
      params.append('lang', currentLangFilter);
    }
    if (currentTag) {
      params.append('tag', currentTag);
    }

    api
      .get(`/posts?${params.toString()}`)
      .then((res) => {
        const data = res?.data || res;
        setPosts(data.posts || []);
        setPagination({
          page: data.page || 1,
          pages: data.pages || 1,
          total: data.total || 0
        });
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [currentLangFilter, currentTag, currentSort, currentPage]);

  const handlePageChange = (newPage) => {
    const nextParams = new URLSearchParams(searchParams);
    if (newPage > 1) {
      nextParams.set('page', newPage);
    } else {
      nextParams.delete('page');
    }
    setSearchParams(nextParams);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTagClick = (tag) => {
    const nextParams = new URLSearchParams(searchParams);
    const normalizedTag = (tag || '').toLowerCase();
    if (normalizedTag && normalizedTag !== currentTag) {
      nextParams.set('tag', normalizedTag);
    } else {
      nextParams.delete('tag');
    }
    nextParams.delete('page'); // Reset về trang 1
    setSearchParams(nextParams);
  };

  const handleLangFilterChange = (filterVal) => {
    const nextParams = new URLSearchParams(searchParams);
    if (filterVal && filterVal !== 'all') {
      nextParams.set('lang', filterVal);
    } else {
      nextParams.delete('lang');
    }
    nextParams.delete('page'); // Reset về trang 1
    setSearchParams(nextParams);
  };

  const handleSortChange = (sortVal) => {
    const nextParams = new URLSearchParams(searchParams);
    if (sortVal && sortVal !== 'newest') {
      nextParams.set('sort', sortVal);
    } else {
      nextParams.delete('sort');
    }
    nextParams.delete('page');
    setSearchParams(nextParams);
  };

  const handleResetFilters = () => {
    setSearchParams(new URLSearchParams());
    setSearchKeyword('');
  };

  const filteredPosts = posts.filter(
    (p) =>
      !searchKeyword.trim() ||
      p.title.toLowerCase().includes(searchKeyword.toLowerCase()) ||
      (p.excerpt && p.excerpt.toLowerCase().includes(searchKeyword.toLowerCase()))
  );

  const visibleTags = showAllTags ? tags : tags.slice(0, 8);
  const hasExtraTags = tags.length > 8;

  const formatDate = (dateString) => {
    if (!dateString) return '';
    try {
      const d = new Date(dateString);
      return d.toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return '';
    }
  };

  // Featured post is the first post on page 1 with no active search/tag filter
  const isDefaultView = currentPage === 1 && !currentTag && !searchKeyword.trim() && currentSort === 'newest';
  const featuredPost = isDefaultView && filteredPosts.length > 0 ? filteredPosts[0] : null;
  const gridPosts = featuredPost ? filteredPosts.slice(1) : filteredPosts;

  return (
    <div className="space-y-10 py-8 sm:py-10 font-mono animate-fade-in">
      {/* 1. Header Section */}
      <div className="space-y-2 pb-4 border-b border-zinc-300 dark:border-[#292e42]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-xs sm:text-sm font-semibold text-emerald-700 dark:text-[#9ece6a]">
            $ ls -la ~/posts/
          </div>
          {!isLoading && (
            <span className="text-[11px] px-2 py-0.5 rounded-sm bg-zinc-100 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-zinc-600 dark:text-[#828bb8]">
              total {pagination.total}
            </span>
          )}
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-zinc-900 dark:text-[#c0caf5] tracking-tight">
          {t('blog.title')}
        </h1>
        <p className="text-zinc-600 dark:text-[#828bb8] text-xs sm:text-sm leading-relaxed max-w-3xl">
          {t('blog.subtitle')}
        </p>
      </div>

      {/* 2. Structured 2-Tier Filter Bar */}
      <div className="space-y-3 bg-white dark:bg-[#24283b] p-4 rounded border border-zinc-300 dark:border-[#292e42]">
        {/* Tier 1: Search input + Language Segmented Control + Sort selector */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 dark:text-[#828bb8] absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder={t('blog.search_placeholder')}
              className="w-full pl-9 pr-4 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-xs sm:text-sm outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/70 transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* Language Segmented Control */}
            <div className="inline-flex p-0.5 rounded bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-xs font-semibold shrink-0">
              <button
                type="button"
                onClick={() => handleLangFilterChange('all')}
                className={`px-3 py-1.5 rounded-sm transition-colors ${
                  currentLangFilter === 'all'
                    ? 'bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] font-bold'
                    : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                }`}
              >
                {t('blog.lang_all')}
              </button>
              <button
                type="button"
                onClick={() => handleLangFilterChange('vi')}
                className={`px-3 py-1.5 rounded-sm transition-colors ${
                  currentLangFilter === 'vi'
                    ? 'bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] font-bold'
                    : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                }`}
              >
                VI
              </button>
              <button
                type="button"
                onClick={() => handleLangFilterChange('en')}
                className={`px-3 py-1.5 rounded-sm transition-colors ${
                  currentLangFilter === 'en'
                    ? 'bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] font-bold'
                    : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                }`}
              >
                EN
              </button>
            </div>

            {/* Sort Selector */}
            <div className="inline-flex p-0.5 rounded bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-xs font-semibold shrink-0">
              <button
                type="button"
                onClick={() => handleSortChange('newest')}
                className={`px-3 py-1.5 rounded-sm transition-colors ${
                  currentSort === 'newest'
                    ? 'bg-zinc-900 dark:bg-[#e0af68] text-white dark:text-[#1a1b26] font-bold'
                    : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                }`}
              >
                {t('blog.sort_newest')}
              </button>
              <button
                type="button"
                onClick={() => handleSortChange('popular')}
                className={`px-3 py-1.5 rounded-sm transition-colors ${
                  currentSort === 'popular'
                    ? 'bg-zinc-900 dark:bg-[#e0af68] text-white dark:text-[#1a1b26] font-bold'
                    : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                }`}
              >
                {t('blog.sort_popular')}
              </button>
            </div>
          </div>
        </div>

        {/* Tier 2: Normalized Tags Cloud */}
        <div className="pt-3 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex items-center gap-1.5 flex-wrap">
          <Tag className="w-3.5 h-3.5 text-zinc-500 dark:text-[#828bb8] mr-1 shrink-0" />
          <button
            onClick={() => handleTagClick('')}
            className={`px-2.5 py-1 rounded-sm text-xs font-semibold border transition-colors ${
              !currentTag
                ? 'bg-blue-600 dark:bg-[#7aa2f7] border-blue-600 dark:border-[#7aa2f7] text-white dark:text-[#1a1b26]'
                : 'bg-zinc-50 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5] border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7]'
            }`}
          >
            [{t('blog.all_tags')}]
          </button>

          {visibleTags.map((tObj) => {
            const isSelected = currentTag === tObj.tag.toLowerCase();
            return (
              <button
                key={tObj.tag}
                onClick={() => handleTagClick(tObj.tag)}
                className={`px-2.5 py-1 rounded-sm text-xs font-medium border transition-colors ${
                  isSelected
                    ? 'bg-blue-600 dark:bg-[#7aa2f7] border-blue-600 dark:border-[#7aa2f7] text-white dark:text-[#1a1b26] font-bold'
                    : 'bg-zinc-50 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5] border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7]'
                }`}
              >
                [#{tObj.tag} <span className="opacity-75">({tObj.count})</span>]
              </button>
            );
          })}

          {hasExtraTags && (
            <button
              onClick={() => setShowAllTags(!showAllTags)}
              className="px-2.5 py-1 rounded-sm text-xs font-semibold text-blue-600 dark:text-[#7aa2f7] border border-transparent hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors inline-flex items-center gap-1"
            >
              {showAllTags ? (
                <>
                  <span>{t('blog.collapse_tags')}</span>
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <span>{t('blog.see_more_tags')} (+{tags.length - 8})</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* 3. Posts Presentation */}
      {isLoading ? (
        <div className="space-y-6">
          {/* Skeleton Featured */}
          <div className="h-72 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-200 dark:bg-[#24283b] animate-pulse" />
          {/* Skeleton Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-200 dark:bg-[#24283b] animate-pulse" />
            ))}
          </div>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="text-center py-16 px-4 rounded border border-dashed border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] space-y-4">
          <BookOpen className="w-10 h-10 mx-auto text-zinc-500 dark:text-[#828bb8] stroke-1.5" />
          <div className="space-y-1">
            <p className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
              {t('blog.no_posts')}
            </p>
            <p className="text-xs text-zinc-600 dark:text-[#828bb8]">
              Hãy thử tìm kiếm với từ khóa khác hoặc xóa bớt các bộ lọc đang chọn.
            </p>
          </div>
          <button
            onClick={handleResetFilters}
            className="px-4 py-2 bg-blue-600 dark:bg-[#7aa2f7] hover:bg-blue-700 dark:hover:opacity-90 text-white dark:text-[#1a1b26] rounded text-xs font-bold border border-blue-700 dark:border-[#7aa2f7] transition-colors"
          >
            {t('blog.reset_filter')}
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Featured Post Card (Highlighted Terminal Window) */}
          {featuredPost && (
            <Link
              to={`/blog/${featuredPost.slug}`}
              className="group block terminal-window overflow-hidden hover:ring-1 hover:ring-blue-600 dark:hover:ring-[#7aa2f7] transition-all"
            >
              <div className="terminal-window-bar px-4 py-2 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 dark:bg-[#f7768e]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 dark:bg-[#e0af68]" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-[#9ece6a]" />
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-amber-50 dark:bg-[#1a1b26] border border-amber-300 dark:border-[#e0af68]/60 text-amber-700 dark:text-[#e0af68] font-bold text-[11px] shrink-0">
                    {featuredPost.is_pinned ? <Pin className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                    <span>{featuredPost.is_pinned ? (lang === 'en' ? 'PINNED' : 'Đã ghim') : t('blog.featured_badge')}</span>
                  </span>
                  <span className="hidden sm:inline text-zinc-600 dark:text-[#828bb8] truncate">
                    ~/posts/{featuredPost.slug}.md
                  </span>
                </div>

                <span className="px-2 py-0.5 rounded-sm bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] text-[11px] font-bold uppercase tracking-wider shrink-0">
                  {featuredPost.lang}
                </span>
              </div>

              <div className="flex flex-col lg:flex-row bg-white dark:bg-[#24283b]">
                <div className="lg:w-7/12 h-60 sm:h-72 overflow-hidden relative bg-zinc-900 border-b lg:border-b-0 lg:border-r border-zinc-300 dark:border-[#292e42]">
                  <img
                    src={featuredPost.cover_image || 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1200&auto=format&fit=crop&q=80'}
                    alt={lang === 'en' ? (featuredPost.title_en || featuredPost.title) : featuredPost.title}
                    className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
                  />
                </div>

                <div className="lg:w-5/12 p-5 sm:p-7 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 text-[11px] text-zinc-600 dark:text-[#828bb8] font-medium flex-wrap">
                      {featuredPost.created_at && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-emerald-700 dark:text-[#9ece6a]" />
                          {formatDate(featuredPost.created_at)}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                        {featuredPost.reading_time} {t('blog.reading_time')}
                      </span>
                      <span className="flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5 text-amber-700 dark:text-[#e0af68]" />
                        {featuredPost.views} {t('blog.views')}
                      </span>
                    </div>

                    <h2
                      title={lang === 'en' ? (featuredPost.title_en || featuredPost.title) : featuredPost.title}
                      className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors line-clamp-2 leading-snug"
                    >
                      {lang === 'en' ? (featuredPost.title_en || featuredPost.title) : featuredPost.title}
                    </h2>

                    <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] line-clamp-3 leading-relaxed">
                      {(lang === 'en' ? (featuredPost.excerpt_en || featuredPost.excerpt) : featuredPost.excerpt) || 'Khám phá bài viết chuyên sâu về kỹ thuật, kiến trúc phần mềm và các giải pháp tối ưu hệ thống...'}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-sm bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] flex items-center justify-center font-bold text-xs">
                        K
                      </div>
                      <span className="text-xs font-semibold text-zinc-700 dark:text-[#c0caf5]">
                        Đỗ Trí Kiên
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-[#7aa2f7] group-hover:underline">
                      <span>{lang === 'en' ? 'Read now' : 'Đọc ngay'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          )}

          {/* Standard Posts Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {gridPosts.map((post) => (
              <Link
                key={post.id}
                to={`/blog/${post.slug}`}
                className="group rounded overflow-hidden bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors flex flex-col h-full"
              >
                {/* ls -l Metadata Header Strip */}
                <div className="px-3.5 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-emerald-700 dark:text-[#9ece6a] truncate">
                    -rw-r--r-- {post.created_at ? formatDate(post.created_at) : ''}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {post.is_pinned && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-amber-50 dark:bg-[#1a1b26] border border-amber-300 dark:border-[#e0af68]/60 text-amber-700 dark:text-[#e0af68] text-[10px] font-bold uppercase shrink-0">
                        <Pin className="w-2.5 h-2.5" />
                        <span>{lang === 'en' ? 'PINNED' : 'Đã ghim'}</span>
                      </span>
                    )}
                    <span className="px-1.5 py-0.5 rounded-sm bg-zinc-900 dark:bg-[#1a1b26] border border-zinc-700 dark:border-[#292e42] text-amber-300 dark:text-[#e0af68] text-[10px] font-bold uppercase tracking-wider shrink-0">
                      {post.lang}
                    </span>
                  </div>
                </div>

                {/* Card Thumbnail */}
                <div className="h-40 sm:h-44 overflow-hidden bg-zinc-900 border-b border-zinc-300 dark:border-[#292e42]">
                  <img
                    src={post.cover_image || 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&auto=format&fit=crop&q=80'}
                    alt={lang === 'en' ? (post.title_en || post.title) : post.title}
                    className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
                  />
                </div>

                {/* Card Body */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-2">
                    {/* Metadata */}
                    <div className="flex items-center gap-3 text-[11px] text-zinc-600 dark:text-[#828bb8] font-medium flex-wrap">
                      {post.created_at && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-emerald-700 dark:text-[#9ece6a]" />
                          {formatDate(post.created_at)}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-blue-600 dark:text-[#7aa2f7]" />
                        {post.reading_time} {t('blog.reading_time')}
                      </span>
                      <span className="flex items-center gap-1">
                        <Eye className="w-3 h-3 text-amber-700 dark:text-[#e0af68]" />
                        {post.views}
                      </span>
                    </div>

                    {/* Post Title */}
                    <h2
                      title={lang === 'en' ? (post.title_en || post.title) : post.title}
                      className="text-base font-bold text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors line-clamp-2 leading-snug"
                    >
                      {lang === 'en' ? (post.title_en || post.title) : post.title}
                    </h2>

                    {/* Excerpt with Fallback description */}
                    <p className="text-xs text-zinc-600 dark:text-[#828bb8] line-clamp-3 leading-relaxed">
                      {(lang === 'en' ? (post.excerpt_en || post.excerpt) : post.excerpt) || 'Nội dung chia sẻ chi tiết về kiến trúc, thực hành tốt nhất và các giải pháp thực tế trong phát triển phần mềm...'}
                    </p>
                  </div>

                  {/* Card Footer: Tags & Author */}
                  <div className="pt-3 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex items-center justify-between gap-2 mt-auto">
                    <div className="flex flex-wrap gap-1.5 min-w-0 flex-1">
                      {post.tags?.slice(0, 2).map((tVal, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-sm bg-zinc-50 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5] text-[11px] font-medium border border-zinc-300 dark:border-[#292e42] truncate max-w-[130px]"
                        >
                          [#{tVal.toLowerCase()}]
                        </span>
                      ))}
                    </div>

                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      title={`Tác giả: ${post.author?.display_name || post.author?.username || 'tumivn'}`}
                    >
                      <div className="w-5 h-5 rounded-sm bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] flex items-center justify-center font-bold text-[10px]">
                        {(post.author?.display_name || post.author?.username || 'K').charAt(0).toUpperCase()}
                      </div>
                      <span className="text-[11px] text-zinc-600 dark:text-[#828bb8] font-medium hidden sm:inline">
                        @{post.author?.username || 'tumivn'}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination Controls */}
          {pagination.pages > 1 && (
            <div className="pt-8 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex justify-center">
              <Pagination
                currentPage={pagination.page}
                totalPages={pagination.pages}
                onPageChange={handlePageChange}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
