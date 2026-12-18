import React, { useState, useEffect } from 'react';
import { useParams, Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Clock,
  Eye,
  Share2,
  Bookmark,
  BookmarkCheck,
  Heart,
  ArrowLeft,
  ArrowRight,
  SidebarClose,
  SidebarOpen,
  Type,
  BookOpen
} from 'lucide-react';
import api, { userLibraryApi } from '../../services/api';
import TableOfContents from '../../components/TableOfContents';
import ReactionBar from '../../components/ReactionBar';
import AudioPlayer from '../../components/AudioPlayer';
import CodeBlock from '../../components/CodeBlock';
import CommentSection from '../../components/CommentSection';
import ShareButtons from '../../components/ShareButtons';
import CopyForLLMButton from '../../components/CopyForLLMButton';
import { useApp } from '../../contexts/AppContext';
import useSEO from '../../hooks/useSEO';
import NotFound from './NotFound';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

export default function BlogDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const previewToken = searchParams.get('preview');
  const { user, readingFontSize, t, lang } = useApp();
  const [post, setPost] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useSEO({
    title: post?.title,
    description: post?.excerpt || post?.title,
    image: post?.cover_image,
    type: 'article',
    jsonLd: post
      ? {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title,
          description: post.excerpt || post.title,
          image: post.cover_image ? [post.cover_image] : undefined,
          datePublished: post.created_at,
          dateModified: post.updated_at || post.created_at,
          author: {
            '@type': 'Person',
            name: post.author?.display_name || post.author?.username || 'AllinOneBlog'
          }
        }
      : null
  });
  const [isReaderMode, setIsReaderMode] = useState(false);
  const [fontSize, setFontSize] = useState(() => {
    return localStorage.getItem('blog_font_size') || (readingFontSize === 'small' ? 'sm' : readingFontSize === 'large' ? 'lg' : 'base');
  });
  const [fontFamily, setFontFamily] = useState(() => localStorage.getItem('blog_font_family') || 'sans');
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isLiked, setIsLiked] = useState(false);

  const hasHeadings = React.useMemo(() => {
    if (!post?.content) return false;
    return /^(#{2,3})\s+(.+)$/m.test(post.content);
  }, [post?.content]);

  const renderedContent = React.useMemo(() => {
    if (!post?.content) return '';
    if (post.content_type === 'richtext') {
      return DOMPurify.sanitize(post.content);
    }

    const renderer = new marked.Renderer();
    renderer.heading = ({ text, depth }) => {
      const id = text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
      return `<h${depth} id="${id}" class="scroll-mt-24 font-bold tracking-tight">${text}</h${depth}>`;
    };

    const rawHtml = marked.parse(post.content, { renderer, breaks: true, gfm: true });
    return DOMPurify.sanitize(rawHtml);
  }, [post?.content, post?.content_type]);

  const fetchedRef = React.useRef(false);

  useEffect(() => {
    const postLang = post?.language || post?.lang;
    if (post && postLang && lang && postLang !== lang && Array.isArray(post.translations)) {
      const sibling = post.translations.find(
        (tr) => (tr.language || tr.lang) === lang && tr.status === 'published' && tr.slug
      );
      if (sibling) {
        navigate(`/blog/${sibling.slug}`, { replace: true });
      }
    }
  }, [post, lang, navigate]);

  useEffect(() => {
    if (readingFontSize) {
      const mapped = readingFontSize === 'small' ? 'sm' : readingFontSize === 'large' ? 'lg' : 'base';
      setFontSize(mapped);
    }
  }, [readingFontSize]);

  useEffect(() => {
    const postLang = post?.language || post?.lang;
    if (post && postLang && lang && postLang !== lang && Array.isArray(post.translations)) {
      const sibling = post.translations.find(
        (tr) => (tr.language || tr.lang) === lang && tr.status === 'published' && tr.slug
      );
      if (sibling) {
        navigate(`/blog/${sibling.slug}`, { replace: true });
      }
    }
  }, [post, lang, navigate]);

  useEffect(() => {
    // Ngăn React StrictMode kích hoạt 2 lần trong 1 lần vào trang
    if (fetchedRef.current) return;
    fetchedRef.current = true;

    setIsLoading(true);
    const fetchPromise = previewToken
      ? api.get(`/posts/${slug}/preview?token=${previewToken}`)
      : api.get(`/posts/${slug}`);

    fetchPromise
      .then(res => {
        const postData = res?.data || res;
        setPost(postData);
        // Tự động ghi vào lịch sử đọc nếu đã đăng nhập và kiểm tra like/bookmark
        if (user && postData?.id) {
          api.post(`/user/history/${postData.id}`).catch(() => {});
          
          // Kiểm tra xem bài viết đã được like / bookmark chưa
          Promise.all([
            userLibraryApi.getLikes(),
            userLibraryApi.getBookmarks()
          ]).then(([likeRes, bookRes]) => {
            const likeData = likeRes?.data || likeRes;
            const bookData = bookRes?.data || bookRes;
            const likesArr = Array.isArray(likeData) ? likeData : likeData?.likes || [];
            const booksArr = Array.isArray(bookData) ? bookData : bookData?.bookmarks || [];
            setIsLiked(likesArr.some(item => item.post?.id === postData.id || item.post_id === postData.id));
            setIsBookmarked(booksArr.some(item => item.post?.id === postData.id || item.post_id === postData.id));
          }).catch(() => {});
        }
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));

    return () => {
      // Khi người dùng chuyển sang bài viết khác, reset ref để bài mới được đếm
      fetchedRef.current = false;
    };
  }, [slug, previewToken, user]);

  const toggleLike = async () => {
    if (!user) {
      alert('Vui lòng đăng nhập để thích bài viết và lưu vào Thư viện của bạn.');
      return;
    }
    try {
      const res = await userLibraryApi.toggleLike(post.id);
      const resData = res?.data || res;
      if (resData?.liked !== undefined) {
        setIsLiked(resData.liked);
      } else {
        setIsLiked(!isLiked);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const toggleBookmark = async () => {
    if (!user) {
      alert('Vui lòng đăng nhập để lưu bài viết vào Thư viện của bạn.');
      return;
    }
    try {
      if (isBookmarked) {
        await api.delete(`/user/bookmarks/${post.id}`);
        setIsBookmarked(false);
      } else {
        await api.post(`/user/bookmarks/${post.id}`);
        setIsBookmarked(true);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const changeFontSize = (size) => {
    setFontSize(size);
    localStorage.setItem('blog_font_size', size);
  };

  const changeFontFamily = (family) => {
    setFontFamily(family);
    localStorage.setItem('blog_font_family', family);
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto py-12 space-y-6 font-mono animate-pulse">
        <div className="h-10 bg-zinc-200 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded w-3/4" />
        <div className="h-6 bg-zinc-200 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded w-1/4" />
        <div className="h-96 bg-zinc-200 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded" />
      </div>
    );
  }

  if (!post) {
    return <NotFound />;
  }

  const fontClass = fontFamily === 'serif' ? 'font-reading-serif' : fontFamily === 'mono' ? 'font-reading-mono' : 'font-reading-sans';
  const sizeClass = fontSize === 'sm' ? 'text-sm leading-relaxed' : fontSize === 'lg' ? 'text-lg leading-relaxed' : fontSize === 'xl' ? 'text-xl leading-loose' : 'text-base leading-relaxed';

  const fontFamilyOptions = [
    { id: 'sans', label: 'Sans', title: 'Font Không chân (Sans-serif - Hiện đại)' },
    { id: 'serif', label: 'Serif', title: 'Font Có chân (Serif - Sách báo / Tạp chí)' },
    { id: 'mono', label: 'Mono', title: 'Font Đơn cách (Monospace - Lập trình)' }
  ];

  const fontSizeOptions = [
    { id: 'base', label: 'A', sizeCls: 'text-xs', title: 'Cỡ chữ tiêu chuẩn (16px)' },
    { id: 'lg', label: 'A+', sizeCls: 'text-sm font-semibold', title: 'Cỡ chữ lớn (18px)' },
    { id: 'xl', label: 'A++', sizeCls: 'text-base font-bold', title: 'Cỡ chữ cực lớn (20px)' }
  ];

  return (
    <div className="py-8 space-y-6 font-mono animate-fade-in">
      {post.status === 'draft' && (
        <div className="p-3.5 bg-amber-50 dark:bg-[#24283b] border border-amber-400 dark:border-[#e0af68]/60 rounded flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-amber-800 dark:text-[#e0af68]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-[#e0af68] animate-pulse shrink-0" />
            <span>Chế độ Xem Trước Bản Nháp (Draft Preview Mode) - Bài viết chưa được công khai.</span>
          </div>
          <Link
            to="/admin"
            className="px-3 py-1 bg-amber-200 dark:bg-[#1a1b26] border border-amber-400 dark:border-[#e0af68]/60 text-amber-900 dark:text-[#e0af68] rounded-sm hover:opacity-80 transition-opacity"
          >
            Quay lại Admin
          </Link>
        </div>
      )}

      {/* Top Terminal Breadcrumb & Reading Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]">
        <Link
          to="/blog"
          className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
          <span className="text-emerald-700 dark:text-[#9ece6a] hidden sm:inline">~/posts/</span>
          <span>Danh sách bài viết</span>
        </Link>

        {/* Reader Mode & Font Adjustment */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Reader Mode Toggle */}
          <button
            onClick={() => setIsReaderMode(!isReaderMode)}
            className={`px-2.5 py-1.5 rounded-sm border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              isReaderMode
                ? 'bg-blue-600 dark:bg-[#7aa2f7] border-blue-600 dark:border-[#7aa2f7] text-white dark:text-[#1a1b26]'
                : 'bg-zinc-50 dark:bg-[#1a1b26] border-zinc-300 dark:border-[#292e42] text-zinc-700 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7]'
            }`}
            title="Đóng / mở thanh mục lục bên phải để tập trung đọc"
          >
            {isReaderMode ? <SidebarOpen className="w-3.5 h-3.5" /> : <SidebarClose className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Chế độ đọc tập trung</span>
          </button>

          {/* Font Family Switcher */}
          <div className="flex items-center rounded-sm bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] p-0.5 text-xs">
            <Type className="w-3.5 h-3.5 text-zinc-500 dark:text-[#828bb8] mx-1.5 hidden sm:inline" />
            {fontFamilyOptions.map((opt) => (
              <button
                key={opt.id}
                onClick={() => changeFontFamily(opt.id)}
                className={`px-2.5 py-1 rounded-sm text-xs transition-colors ${
                  fontFamily === opt.id
                    ? 'bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] font-bold'
                    : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                }`}
                title={opt.title}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Font Size Adjuster */}
          <div className="flex items-center rounded-sm bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] p-0.5 text-xs">
            {fontSizeOptions.map((opt) => (
              <button
                key={opt.id}
                onClick={() => changeFontSize(opt.id)}
                className={`px-2 py-1 rounded-sm transition-colors ${opt.sizeCls} ${
                  fontSize === opt.id
                    ? 'bg-zinc-900 dark:bg-[#e0af68] text-white dark:text-[#1a1b26] font-bold'
                    : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                }`}
                title={opt.title}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Like Post Button */}
          <button
            onClick={toggleLike}
            className={`p-1.5 rounded-sm border text-xs font-medium transition-colors flex items-center gap-1 ${
              isLiked
                ? 'bg-rose-50 dark:bg-[#1e202f] border-rose-400 dark:border-[#f7768e] text-rose-600 dark:text-[#f7768e]'
                : 'bg-zinc-50 dark:bg-[#1a1b26] border-zinc-300 dark:border-[#292e42] text-zinc-600 dark:text-[#828bb8] hover:border-rose-400 dark:hover:border-[#f7768e]'
            }`}
            title="Thích bài viết (Lưu vào Thư viện cá nhân)"
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-500 text-rose-500 dark:fill-[#f7768e] dark:text-[#f7768e]' : ''}`} />
          </button>

          {/* Bookmark */}
          <button
            onClick={toggleBookmark}
            className={`p-1.5 rounded-sm border text-xs font-medium transition-colors ${
              isBookmarked
                ? 'bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] border-blue-600 dark:border-[#7aa2f7]'
                : 'bg-zinc-50 dark:bg-[#1a1b26] border-zinc-300 dark:border-[#292e42] text-zinc-600 dark:text-[#828bb8] hover:border-blue-600 dark:hover:border-[#7aa2f7]'
            }`}
            title="Lưu vào thư viện cá nhân"
          >
            {isBookmarked ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
          </button>

          {/* Quick Share Buttons & Copy for LLM on Top */}
          <div className="flex items-center gap-2 pl-2 border-l border-zinc-300 dark:border-[#292e42]">
            <CopyForLLMButton
              getMarkdown={() => {
                const tagsStr = Array.isArray(post.tags) ? post.tags.join(', ') : (post.tags || '');
                const authorName = post.author?.display_name || post.author?.username || 'AllinOneBlog';
                return [
                  `# ${post.title}`,
                  '',
                  `> **URL:** ${window.location.href}`,
                  `> **Author:** @${authorName}`,
                  tagsStr ? `> **Tags:** ${tagsStr}` : null,
                  post.created_at ? `> **Published:** ${post.created_at}` : null,
                  '',
                  '---',
                  '',
                  post.content || ''
                ].filter((line) => line !== null).join('\n');
              }}
            />
            <div className="hidden sm:block">
              <ShareButtons title={post.title} />
            </div>
          </div>
        </div>
      </div>

      {/* Series Navigation Banner (If article belongs to a series) */}
      {post.series && (
        <div className="p-4 rounded bg-white dark:bg-[#24283b] border border-blue-400 dark:border-[#7aa2f7]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-sm bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] shrink-0">
              <BookOpen className="w-4 h-4" />
            </span>
            <div>
              <p className="text-xs font-semibold text-blue-700 dark:text-[#7aa2f7]">
                Bước {post.order_index || 1}{post.series.total_items ? `/${post.series.total_items}` : (post.series.total_posts ? `/${post.series.total_posts}` : '')} trong lộ trình:
              </p>
              <Link
                to={`/series/${post.series.slug}`}
                className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
              >
                {post.series.title}
              </Link>
            </div>
          </div>

          <Link
            to={`/series/${post.series.slug}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-xs font-bold text-blue-600 dark:text-[#7aa2f7] shrink-0 transition-colors"
          >
            <span>Xem toàn bộ lộ trình</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Main Layout Grid */}
      <div className={`grid gap-10 ${isReaderMode || !hasHeadings ? 'max-w-[72ch] mx-auto w-full' : 'grid-cols-1 lg:grid-cols-4'}`}>
        {/* Article Content Body */}
        <article className={`space-y-6 min-w-0 ${isReaderMode || !hasHeadings ? 'w-full' : 'lg:col-span-3 max-w-[72ch] w-full'}`}>
          {(post.language || post.lang) && lang && (post.language || post.lang) !== lang && (
            <div className="px-4 py-2.5 rounded bg-amber-50 dark:bg-[#24283b] border border-amber-400 dark:border-[#e0af68]/60 text-xs font-medium text-amber-800 dark:text-[#e0af68]">
              {t('blog.translationUnavailable')}
            </div>
          )}

          {/* Header Metadata */}
          <div className="space-y-4 pb-6 border-b border-dashed border-zinc-300 dark:border-[#292e42]">
            <div className="text-xs font-semibold text-emerald-700 dark:text-[#9ece6a] truncate">
              $ cat ~/posts/{post.slug}.md
            </div>

            <div className="flex items-center gap-3 text-xs text-zinc-600 dark:text-[#828bb8] flex-wrap">
              <span className="px-2 py-0.5 rounded-sm bg-blue-50 dark:bg-[#1e202f] border border-blue-300 dark:border-[#7aa2f7]/50 text-blue-700 dark:text-[#7aa2f7] font-bold uppercase">
                {post.lang}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                {post.reading_time} {t('blog.reading_time')}
              </span>
              <span className="flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-amber-700 dark:text-[#e0af68]" />
                {post.views} lượt xem
              </span>
              <span className="text-purple-700 dark:text-[#bb9af7]">
                Tác giả: {post.author?.display_name || (post.author?.username ? `@${post.author.username}` : '@tumivn')}
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-zinc-900 dark:text-[#c0caf5] tracking-tight leading-tight">
              {post.title}
            </h1>

            {post.excerpt && (
              <p className="text-sm sm:text-base text-zinc-600 dark:text-[#828bb8] italic border-l-2 border-blue-600 dark:border-[#7aa2f7] bg-zinc-100/80 dark:bg-[#1e202f] pl-4 pr-3 py-2.5 rounded-r">
                {post.excerpt}
              </p>
            )}
          </div>

          {/* Audio Player (Text-to-Speech) */}
          <AudioPlayer textContent={post.content} title={post.title} />

          {/* Cover Image */}
          {post.cover_image && (
            <div className="rounded overflow-hidden border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] my-6 max-h-[460px]">
              <img src={post.cover_image} alt={post.title} className="w-full h-full object-cover" />
            </div>
          )}

          {/* Content Rendering (keeps .font-reading-sans / .font-reading-serif / .font-reading-mono intact) */}
          <div
            className={`markdown-content max-w-none text-zinc-800 dark:text-[#c0caf5] ${fontClass} ${sizeClass}`}
            dangerouslySetInnerHTML={{ __html: renderedContent }}
          />

          {/* Reactions Bar & Bottom Share Toolkit */}
          <div className="pt-8 border-t border-dashed border-zinc-300 dark:border-[#292e42] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-2">
                  Cảm xúc của bạn về bài viết này:
                </h4>
                <ReactionBar slug={post.slug} initialReactions={post.reactions} />
              </div>

              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-2">
                  Chia sẻ bài viết:
                </h4>
                <ShareButtons title={post.title} />
              </div>
            </div>
          </div>

          {/* Prev / Next Navigation */}
          {post.navigation && (post.navigation.prev || post.navigation.next) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-dashed border-zinc-300 dark:border-[#292e42]">
              {post.navigation.prev ? (
                <Link
                  to={`/blog/${post.navigation.prev.slug}`}
                  className="p-4 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors text-left"
                >
                  <span className="text-xs text-zinc-600 dark:text-[#828bb8] flex items-center gap-1 mb-1">
                    <ArrowLeft className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" /> Bài trước
                  </span>
                  <span className="font-bold text-sm text-zinc-900 dark:text-[#c0caf5] line-clamp-1">
                    {post.navigation.prev.title}
                  </span>
                </Link>
              ) : <div />}

              {post.navigation.next && (
                <Link
                  to={`/blog/${post.navigation.next.slug}`}
                  className="p-4 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors text-right"
                >
                  <span className="text-xs text-zinc-600 dark:text-[#828bb8] flex items-center justify-end gap-1 mb-1">
                    Bài tiếp theo <ArrowRight className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                  </span>
                  <span className="font-bold text-sm text-zinc-900 dark:text-[#c0caf5] line-clamp-1">
                    {post.navigation.next.title}
                  </span>
                </Link>
              )}
            </div>
          )}

          {/* AI Recommended Related Posts */}
          {post.related_posts?.length > 0 && (
            <div className="pt-8 border-t border-dashed border-zinc-300 dark:border-[#292e42] space-y-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-emerald-700 dark:text-[#9ece6a]">
                  $ ai --recommend-related
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-[#c0caf5]">
                  Bài Viết Liên Quan (AI Gợi Ý)
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {post.related_posts.map((rel) => (
                  <Link
                    key={rel.id}
                    to={`/blog/${rel.slug}`}
                    className="group p-4 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
                  >
                    <span className="text-[11px] font-semibold text-blue-600 dark:text-[#7aa2f7]">
                      {rel.reading_time} phút đọc
                    </span>
                    <h4 className="font-bold text-sm text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors line-clamp-2 mt-1">
                      {rel.title}
                    </h4>
                    <p className="text-xs text-zinc-600 dark:text-[#828bb8] line-clamp-2 mt-1">
                      {rel.excerpt}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Comments Section */}
          <CommentSection slug={post.slug} />
        </article>

        {/* Right Sticky Sidebar (TOC) */}
        {!isReaderMode && hasHeadings && (
          <aside className="hidden lg:block lg:col-span-1 space-y-6">
            <div className="sticky top-24 space-y-4">
              <TableOfContents content={post.content} />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
