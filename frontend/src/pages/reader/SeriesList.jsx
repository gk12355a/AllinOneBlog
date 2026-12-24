import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Layers,
  ChevronRight,
  BookOpen,
  Clock,
  Sparkles,
  Search,
  CheckCircle2,
  TrendingUp,
  Tag,
  ArrowRight,
  Award
} from 'lucide-react';
import api from '../../services/api';
import { useApp } from '../../contexts/AppContext';

export default function SeriesList() {
  const { lang, t, user } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [seriesList, setSeriesList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState('all'); // all, beginner, intermediate, advanced

  // Track user reading history from localStorage
  const [readPosts, setReadPosts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('read_posts_list') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    setIsLoading(true);
    api.get('/series')
      .then((res) => {
        const data = res?.data || res;
        setSeriesList(Array.isArray(data) ? data : []);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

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

  // Enhance each series with level & status (Use admin explicit setting if present, otherwise calculate fallback)
  const enrichedSeries = seriesList.map((s) => {
    const totalPosts = s.total_posts || 0;
    const status = s.status || (totalPosts >= 5 ? 'completed' : totalPosts > 0 ? 'updating' : 'upcoming');
    const level = s.level || (
      s.title.toLowerCase().includes('a-z') || s.title.toLowerCase().includes('cơ bản')
        ? 'beginner'
        : s.title.toLowerCase().includes('nâng cao') || s.title.toLowerCase().includes('architecture')
        ? 'advanced'
        : 'intermediate'
    );

    return {
      ...s,
      calculatedStatus: status,
      calculatedLevel: level,
      total_reading_time: s.total_reading_time || (totalPosts * 6)
    };
  });

  const filteredSeries = enrichedSeries.filter((s) => {
    const matchesSearch =
      !searchQuery.trim() ||
      (lang === 'en' ? (s.title_en || s.title) : s.title).toLowerCase().includes(searchQuery.toLowerCase()) ||
      ((lang === 'en' ? (s.description_en || s.description) : s.description) && (lang === 'en' ? (s.description_en || s.description) : s.description).toLowerCase().includes(searchQuery.toLowerCase())) ||
      (s.tags && s.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase())));

    const matchesLevel = selectedLevel === 'all' || s.calculatedLevel === selectedLevel;

    return matchesSearch && matchesLevel;
  });

  const isSingle = filteredSeries.length === 1;

  return (
    <div className="space-y-8 py-10 animate-fade-in min-h-[calc(100vh-14rem)] flex flex-col justify-start font-mono">
      {/* 1. Terminal Header Section */}
      <div className="space-y-2 border-b border-zinc-300 dark:border-[#292e42] pb-6">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-zinc-100 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-xs">
          <span className="text-emerald-700 dark:text-[#9ece6a] font-bold">$</span>
          <span className="text-blue-700 dark:text-[#7aa2f7] font-semibold">ls -la ~/series/</span>
          <span className="text-zinc-500 dark:text-[#828bb8]">[{filteredSeries.length}]</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-zinc-900 dark:text-[#c0caf5] tracking-tight text-balance">
          {t('series.title')}
        </h1>
        <p className="text-zinc-600 dark:text-[#828bb8] text-xs sm:text-sm leading-relaxed max-w-3xl">
          {t('series.subtitle')}
        </p>
      </div>

      {/* 2. Structured Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('series.search_placeholder')}
            className="w-full pl-9 pr-3 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-xs sm:text-sm outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/70"
          />
        </div>

        {/* Level Filters */}
        <div className="inline-flex flex-wrap p-1 rounded bg-zinc-100 dark:bg-[#1e202f] border border-zinc-300 dark:border-[#292e42] text-xs font-semibold shrink-0 gap-1">
          {[
            { id: 'all', label: t('series.all_levels') },
            { id: 'beginner', label: t('series.level_beginner') },
            { id: 'intermediate', label: t('series.level_intermediate') },
            { id: 'advanced', label: t('series.level_advanced') }
          ].map((lvl) => (
            <button
              key={lvl.id}
              onClick={() => setSelectedLevel(lvl.id)}
              className={`px-2.5 py-1 rounded-sm transition-colors ${
                selectedLevel === lvl.id
                  ? 'bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] font-bold'
                  : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] hover:bg-white dark:hover:bg-[#1a1b26]'
              }`}
            >
              [{lvl.label}]
            </button>
          ))}
        </div>
      </div>

      {/* 3. Series Presentation */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div key={i} className="h-64 rounded bg-zinc-200/70 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] animate-pulse"></div>
          ))}
        </div>
      ) : filteredSeries.length === 0 ? (
        <div className="text-center py-16 px-4 rounded border border-dashed border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] space-y-3">
          <Layers className="w-10 h-10 mx-auto text-zinc-400 dark:text-[#828bb8] stroke-1" />
          <p className="text-sm font-bold text-zinc-800 dark:text-[#c0caf5]">
            <span className="text-amber-700 dark:text-[#e0af68] mr-1.5">[empty]</span>
            {t('series.empty')}
          </p>
        </div>
      ) : isSingle ? (
        /* Full-Width Horizontal Featured Card when only 1 series exists to avoid blank half */
        <div className="w-full">
          {filteredSeries.map((s) => (
            <Link
              key={s.id}
              to={`/series/${s.slug}`}
              className="group rounded overflow-hidden bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors flex flex-col lg:flex-row"
            >
              <div className="lg:w-5/12 h-64 sm:h-80 overflow-hidden relative bg-zinc-900 border-b lg:border-b-0 lg:border-r border-zinc-300 dark:border-[#292e42]">
                <img
                  src={s.cover_image || 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1000&auto=format&fit=crop&q=80'}
                  alt={lang === 'en' ? (s.title_en || s.title) : s.title}
                  className="w-full h-full object-cover group-hover:opacity-90 transition-opacity duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1a1b26]/90 via-[#1a1b26]/30 to-transparent pointer-events-none"></div>

                {/* Status Badge */}
                <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-[#1a1b26]/90 border border-[#9ece6a]/60 text-[#9ece6a] text-[11px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9ece6a] animate-pulse"></span>
                  <span>[{t(`series.status_${s.calculatedStatus}`)}]</span>
                </div>

                {/* Level Badge */}
                <div className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[#1a1b26]/90 text-[#e0af68] text-[11px] font-semibold border border-[#292e42]">
                  <Award className="w-3 h-3 text-[#e0af68]" />
                  <span>[{t(`series.level_${s.calculatedLevel}`)}]</span>
                </div>
              </div>

              <div className="lg:w-7/12 p-6 sm:p-8 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-xs font-medium text-zinc-500 dark:text-[#828bb8] flex-wrap">
                    <span className="flex items-center gap-1 text-blue-600 dark:text-[#7aa2f7] font-bold">
                      <BookOpen className="w-3.5 h-3.5" />
                      {s.total_posts} {t('series.posts_count')}
                    </span>
                    {s.total_videos > 0 && (
                      <span className="flex items-center gap-1">
                        | {s.total_videos} {t('series.videos_count')}
                      </span>
                    )}
                    {s.total_reading_time > 0 && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-zinc-400 dark:text-[#828bb8]" />
                        ~{s.total_reading_time} {t('blog.reading_time')}
                      </span>
                    )}
                    {s.updated_at && (
                      <span className="text-zinc-500 dark:text-[#828bb8]">
                        | {t('blog.reading_time') ? 'Cập nhật' : 'Updated'}: {formatDate(s.updated_at)}
                      </span>
                    )}
                  </div>

                  <h2 className="text-xl sm:text-3xl font-extrabold text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors leading-snug">
                    {lang === 'en' ? (s.title_en || s.title) : s.title}
                  </h2>

                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] line-clamp-3 leading-relaxed">
                    {(lang === 'en' ? (s.description_en || s.description) : s.description) || (lang === 'en' ? 'Structured learning path from basics to advanced.' : 'Lộ trình bài viết được cấu trúc tỉ mỉ từ cơ bản đến nâng cao.')}
                  </p>

                  {/* Tech stack tags */}
                  {s.tags && s.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {s.tags.slice(0, 5).map((tg, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-sm bg-zinc-100 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#bb9af7] text-[11px] font-medium border border-zinc-300 dark:border-[#292e42]"
                        >
                          [#{tg}]
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-[#828bb8]">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-[#e0af68]" />
                    <span>Lộ trình hoàn chỉnh chuẩn Clean Architecture</span>
                  </div>

                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] font-bold text-xs transition-colors">
                    <span>$ {t('series.explore_roadmap')}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        /* Multi-column Grid when there are 2 or more series */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSeries.map((s) => (
            <Link
              key={s.id}
              to={`/series/${s.slug}`}
              className="group rounded overflow-hidden bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors flex flex-col h-full"
            >
              <div className="h-48 overflow-hidden bg-zinc-900 relative border-b border-zinc-300 dark:border-[#292e42]">
                <img
                  src={s.cover_image || 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=800&auto=format&fit=crop&q=80'}
                  alt={lang === 'en' ? (s.title_en || s.title) : s.title}
                  className="w-full h-full object-cover group-hover:opacity-90 transition-opacity duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1a1b26]/85 via-[#1a1b26]/20 to-transparent pointer-events-none"></div>

                <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-[#1a1b26]/90 border border-[#9ece6a]/60 text-[#9ece6a] text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9ece6a] animate-pulse"></span>
                  <span>[{t(`series.status_${s.calculatedStatus}`)}]</span>
                </div>

                <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-sm bg-[#1a1b26]/90 text-[#e0af68] text-[10px] font-bold border border-[#292e42]">
                  [{t(`series.level_${s.calculatedLevel}`)}]
                </span>
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5 text-[11px] font-medium text-zinc-500 dark:text-[#828bb8] flex-wrap">
                    <span className="flex items-center gap-1 text-blue-600 dark:text-[#7aa2f7] font-bold">
                      <BookOpen className="w-3.5 h-3.5" />
                      {s.total_posts} {t('series.posts_count')}
                    </span>
                    {s.total_videos > 0 && <span>| {s.total_videos} videos</span>}
                    {s.total_reading_time > 0 && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-zinc-400 dark:text-[#828bb8]" />
                        ~{s.total_reading_time}m
                      </span>
                    )}
                  </div>

                  <h2 className="text-base font-bold text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors line-clamp-2">
                    {lang === 'en' ? (s.title_en || s.title) : s.title}
                  </h2>

                  <p className="text-xs text-zinc-600 dark:text-[#828bb8] line-clamp-3 leading-relaxed">
                    {lang === 'en' ? (s.description_en || s.description) : s.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex items-center justify-between text-xs font-bold text-blue-600 dark:text-[#7aa2f7]">
                  <span>$ {t('series.explore_roadmap')}</span>
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
