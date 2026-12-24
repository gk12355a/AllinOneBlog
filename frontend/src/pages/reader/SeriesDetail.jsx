import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import CopyForLLMButton from '../../components/CopyForLLMButton';
import {
  BookOpen,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  Sparkles,
  PlayCircle,
  Share2,
  Lock,
  Layers,
  FileText,
  Video as VideoIcon,
  Check
} from 'lucide-react';
import api from '../../services/api';
import { seriesService } from '../../services/seriesService';
import { useApp } from '../../contexts/AppContext';

export default function SeriesDetail() {
  const { slug } = useParams();
  const { lang, t, user } = useApp();
  const [series, setSeries] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [completedItemIds, setCompletedItemIds] = useState([]);

  useEffect(() => {
    setIsLoading(true);
    Promise.all([
      api.get(`/series/${slug}`),
      api.get('/profile')
    ])
      .then(([seriesRes, profileRes]) => {
        const sData = seriesRes?.data || seriesRes;
        const pData = profileRes?.data || profileRes;
        setSeries(sData);
        if (pData) setProfile(pData);

        // Fetch user progress if user logged in, else fallback to localStorage
        if (sData?.id) {
          seriesService.getProgress(sData.id)
            .then(progRes => {
              const pData = progRes?.data || progRes;
              if (Array.isArray(pData?.completed_item_ids)) {
                setCompletedItemIds(pData.completed_item_ids);
              }
            })
            .catch(() => {
              try {
                const local = JSON.parse(localStorage.getItem(`series_progress_${sData.id}`) || '[]');
                setCompletedItemIds(local);
              } catch {
                setCompletedItemIds([]);
              }
            });
        }
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [slug]);

  const toggleItemComplete = async (e, item) => {
    e.preventDefault();
    e.stopPropagation();

    const isDone = completedItemIds.includes(item.id);
    const nextCompleted = isDone
      ? completedItemIds.filter((id) => id !== item.id)
      : [...completedItemIds, item.id];

    setCompletedItemIds(nextCompleted);

    // Save locally
    if (series?.id) {
      localStorage.setItem(`series_progress_${series.id}`, JSON.stringify(nextCompleted));
    }

    // Save to backend if user logged in
    if (series?.id && user) {
      try {
        await seriesService.toggleProgress(series.id, item.id);
      } catch (err) {
        console.error('Failed to sync progress to server:', err);
      }
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: (lang === 'en' ? (series?.title_en || series?.title) : series?.title) || t('series.default_title'),
        url: window.location.href
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (isLoading) {
    return (
      <div className="py-12 space-y-6 animate-pulse font-mono">
        <div className="h-8 w-48 bg-zinc-200 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded"></div>
        <div className="h-44 bg-zinc-200 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded"></div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-zinc-200 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded"></div>
          ))}
        </div>
      </div>
    );
  }

  if (!series) {
    return (
      <div className="text-center py-20 space-y-3 font-mono border border-dashed border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#24283b] my-10">
        <Layers className="w-10 h-10 mx-auto text-zinc-400 dark:text-[#828bb8] stroke-1" />
        <p className="text-sm font-bold text-zinc-800 dark:text-[#c0caf5]">
          <span className="text-rose-600 dark:text-[#f7768e] mr-1.5">[404]</span>
          {t('series.not_found')}
        </p>
        <Link to="/series" className="text-xs font-bold text-blue-600 dark:text-[#7aa2f7] hover:underline inline-block">
          &larr; {t('series.back_to_list')}
        </Link>
      </div>
    );
  }

  // Unified items list, deduplicated by translation_group_id for posts
  const rawItems = series.items || [];
  const visibleItems = [];
  const seenGroupIndex = new Map();
  for (const it of rawItems) {
    if (it.item_type === 'post' && it.translation_group_id) {
      const gid = it.translation_group_id;
      if (seenGroupIndex.has(gid)) {
        const existingIdx = seenGroupIndex.get(gid);
        if (it.lang === lang && visibleItems[existingIdx].lang !== lang) {
          visibleItems[existingIdx] = it;
        }
        continue;
      }
      seenGroupIndex.set(gid, visibleItems.length);
    }
    visibleItems.push(it);
  }
  const publishedItems = visibleItems.filter(it => it.item_type !== 'placeholder');
  const totalCount = visibleItems.length;
  const completedCount = visibleItems.filter(it => completedItemIds.includes(it.id)).length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Next learning step (first incomplete item or first published item)
  const nextIncompleteItem = visibleItems.find(it => it.item_type !== 'placeholder' && !completedItemIds.includes(it.id)) || publishedItems[0];

  const getStepLink = (item) => {
    if (item.item_type === 'post') return `/blog/${item.slug}`;
    if (item.item_type === 'video') return `/videos/${item.slug}`;
    return null;
  };

  const levelLabel = {
    beginner: t('series.level_beginner'),
    intermediate: t('series.level_intermediate'),
    advanced: t('series.level_advanced')
  }[series.level || 'beginner'] || t('series.level_beginner');

  const statusLabel = {
    updating: t('series.status_updating'),
    completed: t('series.status_completed'),
    upcoming: t('series.status_upcoming')
  }[series.status || 'updating'] || t('series.status_updating');

  return (
    <div className="py-10 space-y-8 animate-fade-in font-mono">
      {/* 1. Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs font-semibold text-zinc-500 dark:text-[#828bb8] flex-wrap">
        <span className="text-emerald-700 dark:text-[#9ece6a] font-bold">$</span>
        <Link
          to="/series"
          className="flex items-center gap-1.5 text-zinc-600 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{t('series.breadcrumb_all')}</span>
        </Link>
        <span>/</span>
        <span className="text-zinc-900 dark:text-[#c0caf5] truncate max-w-xs sm:max-w-md">
          {series.title}
        </span>
      </nav>

      {/* 2. Series Hero Banner (Terminal Window) */}
      <div className="rounded overflow-hidden bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]">
        <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center justify-between text-[11px] text-zinc-600 dark:text-[#828bb8]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 dark:bg-[#f7768e]" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 dark:bg-[#e0af68]" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-[#9ece6a]" />
            <span className="ml-1 truncate">~/series/{slug}/README.md</span>
          </div>
          <span className="shrink-0 text-blue-700 dark:text-[#7aa2f7] font-bold">[roadmap]</span>
        </div>

        <div className="flex flex-col lg:flex-row">
          {series.cover_image && (
            <div className="lg:w-5/12 h-64 sm:h-80 lg:h-auto overflow-hidden relative bg-zinc-900 shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-300 dark:border-[#292e42]">
              <img
                src={series.cover_image}
                alt={lang === 'en' ? (series.title_en || series.title) : series.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1a1b26]/90 via-[#1a1b26]/40 to-transparent pointer-events-none"></div>

              <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-[#1a1b26]/90 border border-[#292e42] text-[#c0caf5] text-[11px] font-bold">
                <span className={`w-1.5 h-1.5 rounded-full ${series.status === 'completed' ? 'bg-[#9ece6a]' : 'bg-[#e0af68] animate-pulse'}`}></span>
                <span>[{statusLabel}]</span>
              </div>

              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[#c0caf5] text-[11px] gap-2 flex-wrap">
                <span className="px-2.5 py-1 rounded-sm bg-[#1a1b26]/90 border border-[#292e42]">
                  {series.total_posts || 0} {t('series.posts_short')} • {series.total_videos || 0} {t('series.videos_short')}
                </span>
                <span className="px-2.5 py-1 rounded-sm bg-[#1a1b26]/90 border border-[#292e42]">
                  ~{series.total_duration_minutes || 0} {t('series.minutes_study')}
                </span>
              </div>
            </div>
          )}

          <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-sm bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] font-bold border border-blue-300 dark:border-[#7aa2f7]/40">
                    [{t('series.roadmap_badge')}]
                  </span>
                  <span className="px-2 py-0.5 rounded-sm bg-zinc-100 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#e0af68] font-medium border border-zinc-300 dark:border-[#292e42]">
                    [{t('series.level_label')}: {levelLabel}]
                  </span>
                </div>

                <CopyForLLMButton
                  getMarkdown={async () => {
                    const postsInSeries = series.posts || [];
                    const fullPosts = await Promise.all(
                      postsInSeries.map(async (p) => {
                        if (p.content) return p;
                        try {
                          const res = await api.get(`/posts/${p.slug}`);
                          return res?.data || res || p;
                        } catch {
                          return p;
                        }
                      })
                    );

                    const header = [
                      `# Series: ${lang === 'en' ? (series.title_en || series.title) : series.title}`,
                      '',
                      `> **URL:** ${window.location.href}`,
                      `> **Level:** ${levelLabel}`,
                      (lang === 'en' ? (series.description_en || series.description) : series.description) ? `> **Description:** ${lang === 'en' ? (series.description_en || series.description) : series.description}` : null,
                      `> **Total Articles:** ${fullPosts.length}`,
                      '',
                      '---',
                      ''
                    ].filter((line) => line !== null).join('\n');

                    const body = fullPosts.map((p, idx) => [
                      `## ${idx + 1}. ${lang === 'en' ? (p.title_en || p.title) : p.title}`,
                      `> Link: ${window.location.origin}/blog/${p.slug}`,
                      '',
                      (lang === 'en' ? (p.content_en || p.content) : p.content) || (lang === 'en' ? (p.excerpt_en || p.excerpt) : p.excerpt) || ''
                    ].join('\n')).join('\n\n---\n\n');

                    return `${header}\n${body}`;
                  }}
                />
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold text-zinc-900 dark:text-[#c0caf5] tracking-tight leading-snug text-balance">
                {lang === 'en' ? (series.title_en || series.title) : series.title}
              </h1>

              <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] leading-relaxed max-w-2xl text-pretty">
                {lang === 'en' ? (series.description_en || series.description) : series.description}
              </p>
            </div>

            {/* Action Row & Progress Bar */}
            <div className="space-y-4 pt-4 border-t border-dashed border-zinc-300 dark:border-[#292e42]">
              {/* Terminal Progress bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-600 dark:text-[#828bb8]">
                  <span>{t('series.progress')}: {completedCount}/{totalCount} {t('series.items_unit')}</span>
                  <span className="text-blue-600 dark:text-[#7aa2f7] font-bold">[{progressPercent}%]</span>
                </div>
                <div className="w-full h-2.5 rounded-sm bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] overflow-hidden p-0.5">
                  <div
                    className="h-full bg-blue-600 dark:bg-[#9ece6a] rounded-sm transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  ></div>
                </div>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                {nextIncompleteItem && (
                  <Link
                    to={getStepLink(nextIncompleteItem)}
                    className="px-5 py-2.5 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] font-bold text-xs transition-colors inline-flex items-center gap-2"
                  >
                    <PlayCircle className="w-4 h-4" />
                    <span>
                      {completedCount > 0
                        ? `${t('series.continue_learning')}: ${t('series.step')} ${nextIncompleteItem.position}`
                        : t('series.start_learning')}
                    </span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleShare}
                  className="px-4 py-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-zinc-700 dark:text-[#c0caf5] font-semibold text-xs transition-colors inline-flex items-center gap-2"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{copied ? t('series.link_copied') : t('series.share_roadmap')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Main Content: 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Timeline Roadmap (8 Cols) */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-zinc-300 dark:border-[#292e42] pb-3">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
              <span>$ cat ./roadmap.timeline</span>
            </h2>
            <span className="text-[11px] text-zinc-500 dark:text-[#828bb8] font-medium">
              {t('series.click_step_hint')}
            </span>
          </div>

          {/* Timeline Container */}
          <div className="relative pl-6 sm:pl-8 space-y-5 before:absolute before:left-3 sm:before:left-4 before:top-4 before:bottom-4 before:w-px before:bg-zinc-300 dark:before:bg-[#292e42]">
            {visibleItems.map((item, idx) => {
              const isCompleted = completedItemIds.includes(item.id);
              const isPost = item.item_type === 'post';
              const isVideo = item.item_type === 'video';
              const isPlaceholder = item.item_type === 'placeholder';
              const sibling =
                isPost && item.lang && item.lang !== lang
                  ? (item.translations || []).find(
                      (tr) => tr.language === lang && tr.status === 'published'
                    )
                  : null;
              const displayTitle = sibling ? sibling.title : (lang === 'en' ? (item.title_en || item.title) : item.title);
              const displayDuration = sibling?.reading_time
                ? `${sibling.reading_time} ${t('blog.reading_time')}`
                : item.duration;
              const linkUrl = sibling ? `/blog/${sibling.slug}` : getStepLink(item);

              return (
                <div key={item.id} className="relative group">
                  {/* Timeline Node Dot / Checkbox */}
                  {!isPlaceholder ? (
                    <button
                      type="button"
                      onClick={(e) => toggleItemComplete(e, item)}
                      className={`absolute -left-6 sm:-left-8 top-5 w-6 h-6 sm:w-8 sm:h-8 rounded flex items-center justify-center font-bold text-xs transition-colors z-10 border ${
                        isCompleted
                          ? 'bg-emerald-600 dark:bg-[#9ece6a] text-white dark:text-[#1a1b26] border-emerald-600 dark:border-[#9ece6a]'
                          : 'bg-white dark:bg-[#1a1b26] text-blue-600 dark:text-[#7aa2f7] border-blue-600 dark:border-[#7aa2f7] hover:bg-blue-50 dark:hover:bg-[#24283b]'
                      }`}
                      title={isCompleted ? t('series.mark_incomplete') : t('series.mark_complete')}
                    >
                      {isCompleted ? <Check className="w-4 h-4 stroke-[3]" /> : idx + 1}
                    </button>
                  ) : (
                    <div className="absolute -left-6 sm:-left-8 top-5 w-6 h-6 sm:w-8 sm:h-8 rounded bg-zinc-100 dark:bg-[#1e202f] text-zinc-500 dark:text-[#828bb8] border border-zinc-300 dark:border-[#292e42] flex items-center justify-center text-xs font-bold z-10">
                      <span className="text-[11px]">{idx + 1}</span>
                    </div>
                  )}

                  {/* Card View */}
                  {linkUrl ? (
                    <Link
                      to={linkUrl}
                      className={`block p-5 rounded bg-white dark:bg-[#24283b] border transition-colors ${
                        isCompleted
                          ? 'border-emerald-600/60 dark:border-[#9ece6a]/60 bg-emerald-50/30 dark:bg-[#9ece6a]/5'
                          : 'border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-dashed border-zinc-300 dark:border-[#292e42]">
                        <div className="flex items-center gap-2 text-xs font-semibold flex-wrap">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-bold border ${
                            isPost
                              ? 'bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] border-blue-300 dark:border-[#7aa2f7]/40'
                              : 'bg-rose-50 dark:bg-[#f7768e]/15 text-rose-700 dark:text-[#f7768e] border-rose-300 dark:border-[#f7768e]/40'
                          }`}>
                            {isPost ? <FileText className="w-3 h-3" /> : <VideoIcon className="w-3 h-3" />}
                            <span>[{t('series.step')} {idx + 1} • {isPost ? t('series.item_post') : t('series.item_video')}]</span>
                          </span>

                          {item.section_title && (
                            <span className="text-zinc-500 dark:text-[#828bb8] truncate max-w-xs">
                              / {item.section_title}
                            </span>
                          )}

                          <span className="flex items-center gap-1 text-zinc-500 dark:text-[#828bb8] font-normal">
                            <Clock className="w-3.5 h-3.5" />
                            {displayDuration || 'N/A'}
                          </span>
                        </div>

                        {isCompleted && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-[#9ece6a]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>[{t('series.completed_badge')}]</span>
                          </span>
                        )}
                      </div>

                      <h3 className="font-bold text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors text-base mt-3 leading-snug">
                        {displayTitle}
                      </h3>

                      {item.note && (
                        <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] line-clamp-2 mt-2 leading-relaxed">
                          {item.note}
                        </p>
                      )}

                      <div className="pt-3 mt-3 flex items-center justify-between text-xs font-bold text-blue-600 dark:text-[#7aa2f7]">
                        <span>$ {isPost ? t('series.read_post') : t('series.watch_video')}</span>
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </Link>
                  ) : (
                    /* Placeholder Card */
                    <div className="p-5 rounded bg-white dark:bg-[#24283b] border border-dashed border-zinc-300 dark:border-[#292e42] transition-colors hover:border-amber-500 dark:hover:border-[#e0af68]">
                      <div className="flex items-center justify-between text-xs pb-2 border-b border-dashed border-zinc-300 dark:border-[#292e42] gap-2 flex-wrap">
                        <div className="flex items-center gap-2 font-semibold text-zinc-700 dark:text-[#c0caf5]">
                          <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-[#e0af68]" />
                          <span>{t('series.step')} {idx + 1}: {item.section_title || t('series.study_plan')}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded-sm bg-amber-50 dark:bg-[#e0af68]/15 text-amber-700 dark:text-[#e0af68] border border-amber-300 dark:border-[#e0af68]/40 text-[11px] font-bold">
                          [{t('series.status_upcoming')}]
                        </span>
                      </div>

                      <h3 className="font-bold text-zinc-800 dark:text-[#c0caf5] text-sm sm:text-base mt-2.5">
                        {lang === 'en' ? (item.title_en || item.title) : item.title}
                      </h3>

                      {item.note && (
                        <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] mt-1.5 leading-relaxed">
                          {item.note}
                        </p>
                      )}

                      <div className="pt-3 mt-3 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-[#828bb8]">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{t('series.estimated')}: {item.duration || t('series.default_duration')}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Roadmap Highlights & Author Card (4 Cols) */}
        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          <div className="rounded overflow-hidden bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]">
            <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
              <h3 className="text-xs font-bold text-zinc-900 dark:text-[#c0caf5] uppercase tracking-wider">
                {t('series.roadmap_info')}
              </h3>
            </div>

            <div className="p-5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-dashed border-zinc-200 dark:border-[#292e42]">
                <span className="text-zinc-500 dark:text-[#828bb8]">{t('series.total_steps')}</span>
                <span className="font-bold text-zinc-900 dark:text-[#c0caf5]">{totalCount} {t('series.items_unit')}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-dashed border-zinc-200 dark:border-[#292e42]">
                <span className="text-zinc-500 dark:text-[#828bb8]">{t('series.guide_posts')}</span>
                <span className="font-bold text-blue-600 dark:text-[#7aa2f7]">{series.total_posts || 0} {t('series.posts_short')}</span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-dashed border-zinc-200 dark:border-[#292e42]">
                <span className="text-zinc-500 dark:text-[#828bb8]">{t('series.practice_videos')}</span>
                <span className="font-bold text-rose-600 dark:text-[#f7768e]">{series.total_videos || 0} video</span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-zinc-500 dark:text-[#828bb8]">{t('series.upcoming_items')}</span>
                <span className="font-bold text-amber-700 dark:text-[#e0af68]">{series.total_placeholders || 0} {t('series.items_unit')}</span>
              </div>
            </div>
          </div>

          <div className="rounded overflow-hidden bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]">
            <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
              <h3 className="text-xs font-bold text-zinc-900 dark:text-[#c0caf5] uppercase tracking-wider">
                {t('series.author_title')}
              </h3>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center gap-3">
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.full_name || t('series.author_fallback')}
                    className="w-12 h-12 rounded object-cover border border-zinc-300 dark:border-[#292e42] shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] flex items-center justify-center font-bold text-lg shrink-0">
                    {profile?.full_name?.charAt(0) || 'K'}
                  </div>
                )}
                <div>
                  <h4 className="font-bold text-zinc-900 dark:text-[#c0caf5] text-sm">
                    {profile?.full_name || 'Đỗ Trí Kiên'}
                  </h4>
                  <p className="text-xs text-zinc-500 dark:text-[#828bb8]">
                    {profile?.headline || 'DevOps & Full-Stack Engineer'}
                  </p>
                </div>
              </div>

              <p className="text-xs text-zinc-600 dark:text-[#828bb8] leading-relaxed">
                {profile?.bio || 'Các bài viết được đúc kết từ kinh nghiệm thực chiến phát triển ứng dụng Production, containerization và kiến trúc bảo mật.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
