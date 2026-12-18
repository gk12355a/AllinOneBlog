import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  ExternalLink,
  Layers,
  Calendar,
  ChevronRight,
  Code2,
  Share2,
  Check,
  Sparkles
} from 'lucide-react';
import { GithubIcon } from '../../components/SocialIcons';
import api from '../../services/api';
import { useApp } from '../../contexts/AppContext';

export default function ProjectDetail() {
  const { id } = useParams();
  const { t, lang } = useApp();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setLoading(true);
    api.get(`/projects/${id}`)
      .then((res) => {
        setProject(res.data);
      })
      .catch((err) => {
        console.error('Lỗi tải chi tiết dự án:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id]);

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-4 font-mono">
        <div className="w-8 h-8 border-2 border-blue-600 dark:border-[#7aa2f7] border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs text-zinc-500 dark:text-[#828bb8]">$ loading ~/projects/{id}...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4 font-mono border border-dashed border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#24283b] my-10">
        <div className="w-12 h-12 rounded bg-rose-50 dark:bg-[#f7768e]/15 border border-rose-300 dark:border-[#f7768e]/40 text-rose-600 dark:text-[#f7768e] flex items-center justify-center mx-auto">
          <Code2 className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-zinc-900 dark:text-[#c0caf5]">
          <span className="text-rose-600 dark:text-[#f7768e] mr-2">[404]</span>
          {t('project_detail.not_found_title')}
        </h2>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8]">
          {t('project_detail.not_found_desc')}
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:text-[#1a1b26] text-white font-bold text-xs transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('project_detail.back_home')}</span>
        </Link>
      </div>
    );
  }

  return (
    <article className="min-h-screen bg-zinc-50 dark:bg-[#1a1b26] py-10 px-2 sm:px-4 font-mono">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Breadcrumb & Navigation */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <Link
            to="/#projects"
            className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-600 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
          >
            <span className="text-emerald-700 dark:text-[#9ece6a] font-bold">$</span>
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('project_detail.back_to_projects')}</span>
          </Link>

          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#9ece6a]" /> : <Share2 className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />}
            <span>{copied ? t('project_detail.share_copied') : t('project_detail.share')}</span>
          </button>
        </div>

        {/* Project Hero Header */}
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-zinc-100 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-xs">
            <span className="text-emerald-700 dark:text-[#9ece6a] font-bold">$</span>
            <span className="text-blue-700 dark:text-[#7aa2f7] font-semibold">git show ~/projects/{id}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-sm text-xs font-bold bg-blue-50 text-blue-700 border border-blue-300 dark:bg-[#7aa2f7]/15 dark:text-[#7aa2f7] dark:border-[#7aa2f7]/40 uppercase tracking-wide">
              [{project.is_featured ? t('project_detail.featured_badge') : t('project_detail.portfolio_badge')}]
            </span>
            {project.created_at && (
              <span className="flex items-center gap-1 text-xs text-zinc-500 dark:text-[#828bb8]">
                <Calendar className="w-3.5 h-3.5" />
                {new Date(project.created_at).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN')}
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-zinc-900 dark:text-[#c0caf5] tracking-tight leading-tight">
            {lang === 'en' ? (project.title_en || project.title) : project.title}
          </h1>

          <p className="text-sm sm:text-base text-zinc-600 dark:text-[#828bb8] leading-relaxed max-w-3xl">
            {lang === 'en' ? (project.description_en || project.description) : project.description}
          </p>

          {/* Action links: Live Demo & GitHub */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {project.show_demo && project.demo_link && (
              <a
                href={project.demo_link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] font-bold text-xs transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>{t('project_detail.live_demo')}</span>
              </a>
            )}

            {project.show_github && project.github_link && (
              <a
                href={project.github_link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-zinc-900 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] font-bold text-xs transition-colors"
              >
                <GithubIcon className="w-4 h-4" />
                <span>{t('project_detail.source_code')}</span>
              </a>
            )}
          </div>
        </div>

        {/* Project Showcase Image */}
        {project.image_url && (
          <div className="rounded overflow-hidden border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b]">
            <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center gap-2 text-[11px] text-zinc-500 dark:text-[#828bb8]">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 dark:bg-[#f7768e]" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 dark:bg-[#e0af68]" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-[#9ece6a]" />
              <span className="ml-1 truncate">preview.png</span>
            </div>
            <img
              src={project.image_url}
              alt={project.title}
              className="w-full max-h-[500px] object-cover"
            />
          </div>
        )}

        {/* Project Content */}
        {(lang === 'en' ? (project.content_en || project.content) : project.content) && (
          <div className="rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] overflow-hidden">
            <div className="p-5 sm:p-6 text-xs sm:text-sm text-zinc-700 dark:text-[#c0caf5] leading-relaxed whitespace-pre-wrap">
              {lang === 'en' ? (project.content_en || project.content) : project.content}
            </div>
          </div>
        )}

        {/* Tech Stack Section */}
        {project.tech_stack && project.tech_stack.length > 0 && (
          <div className="rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] overflow-hidden">
            <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-[#828bb8] flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                <span>{t('project_detail.tech_stack_title')}</span>
              </h3>
            </div>
            <div className="p-5 flex flex-wrap gap-2">
              {project.tech_stack.map((tech, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1 rounded-sm bg-blue-50 dark:bg-[#1a1b26] text-blue-700 dark:text-[#bb9af7] text-xs font-bold border border-blue-300 dark:border-[#292e42]"
                >
                  [{tech}]
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Bottom CTA */}
        <div className="p-8 rounded bg-white dark:bg-[#24283b] border border-blue-600 dark:border-[#7aa2f7]/60 text-center space-y-4">
          <Sparkles className="w-7 h-7 mx-auto text-amber-600 dark:text-[#e0af68]" />
          <h3 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-[#c0caf5]">{t('project_detail.cta_title')}</h3>
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] max-w-lg mx-auto">
            {t('project_detail.cta_desc')}
          </p>
          <Link
            to="/#contact"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] font-bold text-xs transition-colors"
          >
            <span>$ {t('project_detail.cta_btn')}</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
