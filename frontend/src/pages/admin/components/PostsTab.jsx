import React, { useState, useEffect, useMemo } from 'react';
import {
  Eye, Edit3, Trash2, Upload, Loader2, X, Image as ImageIcon,
  Layers, Lock, Globe, Users, ShieldAlert, UserCheck, AlertTriangle,
  UserX, Search, Plus, Calendar, Clock, Pin
} from 'lucide-react';
import { postApi, mediaApi, seriesApi } from '../../../services/api';
import userService from '../../../services/userService';
import { useApp } from '../../../contexts/AppContext';
import PaginationControl from './PaginationControl';
import NotionEditor from './NotionEditor';

export default function PostsTab({ posts = [], onPostsUpdated }) {
  const { t, lang, user } = useApp();

  const [seriesList, setSeriesList] = useState([]);
  const [allUsersList, setAllUsersList] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Phân trang & Tùy chọn số lượng dòng (pageSize)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);

  // Form State
  const initialPostState = {
    title: '',
    title_en: '',
    slug: '',
    excerpt: '',
    excerpt_en: '',
    content: '',
    content_en: '',
    thumbnail: '',
    language: 'vi',
    status: 'draft',
    visibility: 'public',
    allowed_user_ids: [],
    allowed_roles: [],
    excluded_user_ids: [],
    tags: 'python, web',
    series_id: '',
    order_index: 0,
    is_pinned: false,
    author_id: '',
    translation_group_id: ''
  };
  const [newPost, setNewPost] = useState(initialPostState);
  const [creatingTranslation, setCreatingTranslation] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [excludeSearchQuery, setExcludeSearchQuery] = useState('');
  const [previewToken, setPreviewToken] = useState(null);

  useEffect(() => {
    seriesApi.getSeriesList()
      .then((res) => {
        const data = res?.data || res;
        setSeriesList(Array.isArray(data) ? data : []);
      })
      .catch(console.error);

    userService.getAdminUsers({ limit: 100 })
      .then((res) => {
        const data = res?.data || res;
        const uList = Array.isArray(data) ? data : (data?.users || []);
        setAllUsersList(uList);
      })
      .catch(console.error);
  }, []);

  // Filtered Posts
  const filteredPosts = useMemo(() => {
    return (posts || []).filter((post) => {
      const q = searchTerm.toLowerCase();
      const matchSearch =
        post.title?.toLowerCase().includes(q) ||
        post.slug?.toLowerCase().includes(q) ||
        (post.excerpt && post.excerpt.toLowerCase().includes(q));
      const matchVisibility = visibilityFilter === 'all' || post.visibility === visibilityFilter;
      const matchStatus = statusFilter === 'all' || post.status === statusFilter;
      return matchSearch && matchVisibility && matchStatus;
    });
  }, [posts, searchTerm, visibilityFilter, statusFilter]);

  // Reset trang 1 khi lọc hoặc đổi pageSize
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, visibilityFilter, statusFilter, pageSize]);

  // Dữ liệu phân trang
  const paginatedPosts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredPosts.slice(start, start + pageSize);
  }, [filteredPosts, currentPage, pageSize]);

  const handleOpenCreateModal = () => {
    setEditingPostId(null);
    setNewPost({
      ...initialPostState,
      author_id: user?.id ? String(user.id) : ''
    });
    setUserSearchQuery('');
    setExcludeSearchQuery('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = async (post) => {
    setEditingPostId(post.id);
    const allowedUids = (post.allowed_users || []).map((u) => u.user_id);
    const excludedUids = (post.excluded_users || []).map((u) => u.user_id);
    
    setNewPost({
      title: post.title || '',
      title_en: post.title_en || '',
      slug: post.slug || '',
      excerpt: post.excerpt || '',
      excerpt_en: post.excerpt_en || '',
      content: post.content || '',
      content_en: post.content_en || '',
      thumbnail: post.thumbnail || post.cover_image || '',
      language: post.language || post.lang || 'vi',
      status: post.status || 'draft',
      visibility: post.visibility || 'public',
      allowed_user_ids: allowedUids,
      allowed_roles: post.allowed_roles || [],
      excluded_user_ids: excludedUids,
      tags: Array.isArray(post.tags) ? post.tags.join(', ') : (post.tags || ''),
      series_id: post.series_id || '',
      order_index: post.order_index || 0,
      is_pinned: Boolean(post.is_pinned),
      author_id: post.author_id ? String(post.author_id) : (post.author?.id ? String(post.author.id) : ''),
      translation_group_id: post.translation_group_id || ''
    });
    setIsModalOpen(true);

    if (!post.content) {
      try {
        const res = await postApi.getAdminPostById(post.id);
        const data = res?.data || res;
        if (data) {
          const uids = (data.allowed_users || []).map((u) => u.user_id);
          const exUids = (data.excluded_users || []).map((u) => u.user_id);
          setNewPost((prev) => ({
            ...prev,
            content: data.content || prev.content,
            content_en: data.content_en || prev.content_en,
            title_en: data.title_en || prev.title_en,
            excerpt: data.excerpt || prev.excerpt,
            excerpt_en: data.excerpt_en || prev.excerpt_en,
            thumbnail: data.cover_image || data.thumbnail || prev.thumbnail,
            language: data.lang || data.language || prev.language,
            visibility: data.visibility || prev.visibility,
            allowed_user_ids: uids.length > 0 ? uids : prev.allowed_user_ids,
            allowed_roles: data.allowed_roles || prev.allowed_roles,
            excluded_user_ids: exUids.length > 0 ? exUids : prev.excluded_user_ids,
            series_id: data.series_id || prev.series_id,
            order_index: data.order_index ?? prev.order_index,
            is_pinned: data.is_pinned !== undefined ? Boolean(data.is_pinned) : prev.is_pinned,
            author_id: data.author_id ? String(data.author_id) : prev.author_id,
            tags: Array.isArray(data.tags) ? data.tags.join(', ') : (data.tags || prev.tags),
            translation_group_id: data.translation_group_id ?? prev.translation_group_id
          }));
        }
      } catch (err) {
        console.error('Failed to fetch full post content:', err);
      }
    }
  };

  const handleThumbnailUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingThumbnail(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('apply_watermark', 'true');

    try {
      const res = await mediaApi.upload(formData);
      const data = res?.data || res;
      const uploadedUrl = data?.file?.watermarked_url || data?.file?.url || data?.url;

      if (uploadedUrl) {
        setNewPost((prev) => ({ ...prev, thumbnail: uploadedUrl }));
      } else {
        alert(lang === 'en' ? 'Image uploaded but URL could not be retrieved.' : 'Tải ảnh thành công nhưng không lấy được đường dẫn ảnh.');
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message || (lang === 'en' ? 'Error uploading image' : 'Lỗi khi tải ảnh lên'));
    } finally {
      setUploadingThumbnail(false);
      e.target.value = '';
    }
  };

  const handleSavePost = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    const payload = {
      ...newPost,
      visibility: newPost.visibility || 'public',
      allowed_user_ids: newPost.visibility === 'custom' ? newPost.allowed_user_ids : [],
      allowed_roles: newPost.visibility === 'role' ? newPost.allowed_roles : [],
      excluded_user_ids: newPost.excluded_user_ids || [],
      cover_image: newPost.thumbnail,
      lang: newPost.language,
      series_id: newPost.series_id ? parseInt(newPost.series_id, 10) : null,
      order_index: parseInt(newPost.order_index, 10) || 0,
      author_id: newPost.author_id ? parseInt(newPost.author_id, 10) : undefined,
      tags: typeof newPost.tags === 'string' ? newPost.tags.split(',').map((s) => s.trim()).filter(Boolean) : newPost.tags,
      translation_group_id: newPost.translation_group_id ? newPost.translation_group_id.trim() : null
    };

    if (editingPostId && newPost.visibility !== 'public' && newPost.series_id) {
      const confirmChange = window.confirm(
        lang === 'en' ? 'WARNING: This post belongs to a public Series. Switching to Private will hide it from unauthorized users.\n\nAre you sure you want to continue?' : 'CẢNH BÁO: Bài viết này đang thuộc một Series công khai. Chuyển sang chế độ Riêng tư sẽ làm ẩn bài viết này đối với người dùng không được phân quyền.\n\nBạn có chắc chắn muốn tiếp tục?'
      );
      if (!confirmChange) {
        setIsSaving(false);
        return;
      }
    }

    try {
      if (editingPostId) {
        await postApi.updatePost(editingPostId, payload);
      } else {
        await postApi.createPost(payload);
      }
      setIsModalOpen(false);
      setEditingPostId(null);
      setNewPost(initialPostState);
      if (onPostsUpdated) onPostsUpdated();
    } catch (err) {
      alert(err.response?.data?.message || err?.message || 'Error saving post');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateTranslation = async () => {
    if (!editingPostId || creatingTranslation) return;
    const targetLang = newPost.language === 'vi' ? 'en' : 'vi';
    setCreatingTranslation(true);
    try {
      const res = await postApi.createPostTranslation(editingPostId, targetLang);
      const createdPost = res?.data?.post || res?.data || res;
      if (onPostsUpdated) onPostsUpdated();
      if (createdPost && createdPost.id) {
        await handleOpenEditModal(createdPost);
      }
    } catch (err) {
      alert(err.response?.data?.message || err?.message || 'Error creating translation');
    } finally {
      setCreatingTranslation(false);
    }
  };

  const handleDeletePost = async (id, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(t('admin.delete_confirm_post') || (lang === 'en' ? 'Are you sure you want to delete this post?' : 'Bạn có chắc chắn muốn xóa bài viết này không?'))) return;
    try {
      await postApi.deletePost(id);
      if (onPostsUpdated) onPostsUpdated();
    } catch (err) {
      alert('Error deleting post');
    }
  };

  const handleTogglePin = async (post, e) => {
    if (e) e.stopPropagation();
    try {
      await postApi.togglePinPost(post.id, !post.is_pinned);
      if (onPostsUpdated) onPostsUpdated();
    } catch (err) {
      alert(err.response?.data?.message || err?.message || (lang === 'en' ? 'Error updating pin status' : 'Lỗi khi cập nhật trạng thái ghim'));
    }
  };

  const handleGeneratePreview = async (slug, e) => {
    if (e) e.stopPropagation();
    try {
      const res = await postApi.getPreviewToken(slug);
      const data = res?.data || res;
      const token = data?.preview_token || data?.token;
      if (token) {
        setPreviewToken({ slug, token });
        window.open(`/blog/${slug}?preview=${token}`, '_blank');
      } else {
        alert('Failed to extract preview token');
      }
    } catch (err) {
      alert('Failed to generate preview token');
    }
  };

  return (
    <div className="space-y-4 font-mono animate-fade-in">
      {/* Header & Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-300 dark:border-[#292e42]">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2">
            <span className="text-emerald-700 dark:text-[#9ece6a]">$</span>
            <span>{t('admin.all_posts')}</span>
            <span className="text-xs px-2 py-0.5 rounded-sm border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] text-zinc-700 dark:text-[#7aa2f7] font-bold">
              [{filteredPosts.length}]
            </span>
          </h2>
          <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-0.5">
            // Nhấp trực tiếp vào bài viết để mở popup xem chi tiết & chỉnh sửa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={lang === 'en' ? 'Search posts, slug...' : 'Tìm kiếm bài viết, slug...'}
              className="text-xs pl-8 pr-7 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] w-48 sm:w-60"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-[#828bb8] hover:text-zinc-700 dark:hover:text-[#c0caf5]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Visibility Filter */}
          <select
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-800 dark:text-[#c0caf5] font-medium focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          >
            <option value="all">{lang === 'en' ? 'All visibility' : 'Tất cả quyền'}</option>
            <option value="public">🌐 Public</option>
            <option value="logged_in">{lang === 'en' ? '🔒 Members' : '🔒 Thành viên'}</option>
            <option value="custom">👤 Whitelist</option>
            <option value="role">⭐ Roles</option>
            <option value="unlisted">🔗 Unlisted</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-2.5 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-800 dark:text-[#c0caf5] font-medium focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          >
            <option value="all">{lang === 'en' ? 'All status' : 'Tất cả trạng thái'}</option>
            <option value="published">{lang === 'en' ? 'Published' : 'Đã công khai'}</option>
            <option value="draft">{lang === 'en' ? 'Draft' : 'Bản nháp'}</option>
          </select>

          {/* Create Button */}
          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'en' ? 'New Post' : 'Tạo bài mới'}</span>
          </button>
        </div>
      </div>

      {/* Posts Full-Width List */}
      <div className="border border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#24283b] overflow-hidden divide-y divide-zinc-200 dark:divide-[#292e42]">
        <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] flex items-center justify-between">
          <span>$ ls -la posts/</span>
          <span>[{filteredPosts.length} records]</span>
        </div>

        {filteredPosts.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 dark:text-[#828bb8]">
            <p className="text-xs font-medium">{lang === 'en' ? '[empty] No matching posts found.' : '[empty] Không tìm thấy bài viết nào phù hợp.'}</p>
          </div>
        ) : (
          paginatedPosts.map((post) => {
            const seriesInfo = seriesList.find((s) => s.id === post.series_id);
            return (
              <div
                key={post.id}
                onClick={() => handleOpenEditModal(post)}
                className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-zinc-50 dark:hover:bg-[#1e202f]/70 cursor-pointer transition-colors group"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  {/* Thumbnail */}
                  <div className="w-16 h-12 rounded overflow-hidden bg-zinc-100 dark:bg-[#1a1b26] shrink-0 border border-zinc-300 dark:border-[#292e42] flex items-center justify-center">
                    {post.cover_image || post.thumbnail ? (
                      <img src={post.cover_image || post.thumbnail} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-zinc-400 dark:text-[#828bb8]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase border ${
                          post.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-[#9ece6a]/15 dark:text-[#9ece6a] dark:border-[#9ece6a]/40'
                            : 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-[#e0af68]/15 dark:text-[#e0af68] dark:border-[#e0af68]/40'
                        }`}
                      >
                        {post.status === 'published' ? t('admin.published') : t('admin.draft')}
                      </span>

                      {post.is_pinned && (
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase bg-amber-50 text-amber-700 border border-amber-300 dark:bg-[#e0af68]/15 dark:text-[#e0af68] dark:border-[#e0af68]/40 flex items-center gap-1">
                          <Pin className="w-2.5 h-2.5" />
                          <span>{lang === 'en' ? 'PINNED' : 'Đã ghim'}</span>
                        </span>
                      )}

                      {/* Visibility Badges */}
                      {post.visibility === 'public' && (
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-300 dark:bg-[#7aa2f7]/15 dark:text-[#7aa2f7] dark:border-[#7aa2f7]/40 flex items-center gap-1">
                          <Globe className="w-3 h-3" /> Public
                        </span>
                      )}
                      {post.visibility === 'logged_in' && (
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-300 dark:bg-[#bb9af7]/15 dark:text-[#bb9af7] dark:border-[#bb9af7]/40 flex items-center gap-1">
                          <Lock className="w-3 h-3" /> {lang === 'en' ? 'Members' : 'Thành viên'}
                        </span>
                      )}
                      {post.visibility === 'role' && (
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 dark:bg-[#e0af68]/15 dark:text-[#e0af68] dark:border-[#e0af68]/40 flex items-center gap-1">
                          <Users className="w-3 h-3" /> {lang === 'en' ? 'Role' : 'Vai trò'} {post.allowed_roles?.length ? `(${post.allowed_roles.join(', ')})` : ''}
                        </span>
                      )}
                      {post.visibility === 'custom' && (
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-300 dark:bg-[#f7768e]/15 dark:text-[#f7768e] dark:border-[#f7768e]/40 flex items-center gap-1">
                          <UserCheck className="w-3 h-3" /> Whitelist ({post.allowed_user_ids?.length || post.allowed_users?.length || 0})
                        </span>
                      )}
                      {post.visibility === 'unlisted' && (
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-zinc-100 text-zinc-700 border border-zinc-300 dark:bg-[#1a1b26] dark:text-[#828bb8] dark:border-[#292e42] flex items-center gap-1">
                          🔗 Unlisted
                        </span>
                      )}
                      {post.excluded_users?.length > 0 && (
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-300 dark:bg-[#f7768e]/15 dark:text-[#f7768e] dark:border-[#f7768e]/40 flex items-center gap-1">
                          <UserX className="w-3 h-3" /> Exclude ({post.excluded_users.length})
                        </span>
                      )}

                      {seriesInfo && (
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-medium bg-blue-50 text-blue-700 dark:bg-[#7aa2f7]/15 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40 flex items-center gap-1 truncate max-w-[150px]">
                          <Layers className="w-2.5 h-2.5" />
                          <span className="truncate">{seriesInfo.title}</span>
                        </span>
                      )}

                      <span className="text-[10px] uppercase font-bold text-zinc-500 dark:text-[#828bb8]">[{post.language || post.lang}]</span>
                    </div>

                    <h3 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5] truncate group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors">
                      {post.title}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-0.5">
                      /{post.slug} • {post.views || 0} views • {post.reading_time || 1} min read
                    </p>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center" onClick={(e) => e.stopPropagation()}>
                  {post.status === 'draft' && (
                    <button
                      onClick={(e) => handleGeneratePreview(post.slug, e)}
                      title="Generate Preview Token"
                      className="p-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-zinc-700 dark:text-[#c0caf5] text-xs flex items-center gap-1 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span className="hidden md:inline">{t('admin.preview')}</span>
                    </button>
                  )}
                  <button
                    onClick={(e) => handleTogglePin(post, e)}
                    title={post.is_pinned ? (lang === 'en' ? 'Unpin post' : 'Bỏ ghim bài viết') : (lang === 'en' ? 'Pin post' : 'Ghim bài viết')}
                    className={`p-1.5 rounded border transition-colors ${
                      post.is_pinned
                        ? 'border-amber-400 dark:border-[#e0af68]/60 bg-amber-50 dark:bg-[#e0af68]/15 text-amber-700 dark:text-[#e0af68]'
                        : 'border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] hover:border-amber-400 dark:hover:border-[#e0af68]/60 text-zinc-500 dark:text-[#828bb8]'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleOpenEditModal(post)}
                    className="px-2.5 py-1.5 rounded text-xs font-semibold text-blue-600 dark:text-[#7aa2f7] hover:bg-blue-50 dark:hover:bg-[#7aa2f7]/15 border border-blue-300 dark:border-[#7aa2f7]/40 transition-colors flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{lang === 'en' ? 'Edit' : 'Sửa'}</span>
                  </button>
                  <button
                    onClick={(e) => handleDeletePost(post.id, e)}
                    className="p-1.5 rounded border border-red-300 dark:border-[#f7768e]/40 hover:bg-red-50 dark:hover:bg-[#f7768e]/15 text-red-600 dark:text-[#f7768e] transition-colors"
                    title={lang === 'en' ? 'Delete post' : 'Xóa bài viết'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}

        {/* Thanh Điều Hướng Phân Trang */}
        <PaginationControl
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={filteredPosts.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel={lang === 'en' ? 'posts' : 'bài viết'}
          itemLabelEn="posts"
        />
      </div>

      {/* POPUP MODAL FOR CREATE / EDIT POST */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 animate-fade-in">
          <div className="bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#7aa2f7]/60 rounded w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-scale-up font-mono">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded border border-blue-300 dark:border-[#7aa2f7]/40 bg-blue-50 dark:bg-[#7aa2f7]/15 flex items-center justify-center text-blue-600 dark:text-[#7aa2f7]">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {editingPostId ? (lang === 'en' ? 'Edit Post' : 'Chỉnh Sửa Bài Viết') : (lang === 'en' ? 'Create New Post' : 'Tạo Bài Viết Mới')}
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-[#828bb8]">
                    {editingPostId ? `$ edit post --id=${editingPostId}` : '$ new post --init'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] rounded border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-white dark:hover:bg-[#1a1b26] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleSavePost} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                    {t('admin.title')} *
                  </label>
                  <input
                    type="text"
                    required
                    value={newPost.title}
                    onChange={(e) => setNewPost({ ...newPost, title: e.target.value })}
                    className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    placeholder={lang === 'en' ? 'Post title...' : 'Tiêu đề bài viết...'}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                    {t('admin.slug')}
                  </label>
                  <input
                    type="text"
                    value={newPost.slug}
                    onChange={(e) => setNewPost({ ...newPost, slug: e.target.value })}
                    className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] font-mono"
                    placeholder="tu-dong-sinh-neu-bo-trong"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                    {t('admin.language')}
                  </label>
                  <select
                    value={newPost.language}
                    onChange={(e) => setNewPost({ ...newPost, language: e.target.value })}
                    className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-medium focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                  >
                    <option value="vi">Tiếng Việt</option>
                    <option value="en">English</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                    {t('admin.status')}
                  </label>
                  <select
                    value={newPost.status}
                    onChange={(e) => setNewPost({ ...newPost, status: e.target.value })}
                    className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-medium focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                  >
                    <option value="draft">{t('admin.draft')}</option>
                    <option value="published">{t('admin.published')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                    {lang === 'en' ? 'Author' : 'Tác giả'}
                  </label>
                  <select
                    value={newPost.author_id || ''}
                    onChange={(e) => setNewPost({ ...newPost, author_id: e.target.value })}
                    className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-medium focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                  >
                    <option value="">{lang === 'en' ? 'Default (Creator)' : 'Mặc định (Người tạo)'}</option>
                    {allUsersList.map((u) => (
                      <option key={u.id} value={String(u.id)}>
                        {u.display_name ? `${u.display_name} (@${u.username})` : `@${u.username}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                    {t('admin.tags')}
                  </label>
                  <input
                    type="text"
                    value={newPost.tags}
                    onChange={(e) => setNewPost({ ...newPost, tags: e.target.value })}
                    placeholder="react, python, security"
                    className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-[#c0caf5] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(newPost.is_pinned)}
                  onChange={(e) => setNewPost({ ...newPost, is_pinned: e.target.checked })}
                  className="rounded-sm border-zinc-300 dark:border-[#292e42] accent-amber-600 dark:accent-[#e0af68]"
                />
                <Pin className="w-3.5 h-3.5 text-amber-600 dark:text-[#e0af68]" />
                <span>{lang === 'en' ? 'Pin this post to top' : 'Ghim bài viết lên đầu'}</span>
              </label>

              {editingPostId && (
                <div className="p-3 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1e202f] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-800 dark:text-[#c0caf5]">
                      {t('admin.translationSection', 'Bản dịch (Translation)')}
                    </span>
                    <button
                      type="button"
                      onClick={handleCreateTranslation}
                      disabled={creatingTranslation}
                      className="px-2.5 py-1 text-xs font-bold rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] disabled:opacity-50 transition-colors"
                    >
                      {creatingTranslation
                        ? t('admin.creatingTranslation', 'Đang tạo...')
                        : (newPost.language === 'vi'
                            ? t('admin.createTranslationEn', 'Tạo bản dịch EN')
                            : t('admin.createTranslationVi', 'Tạo bản dịch VI'))}
                    </button>
                  </div>

                  {(() => {
                    const siblings = (posts || []).filter(
                      (p) => p.id !== editingPostId && newPost.translation_group_id && p.translation_group_id === newPost.translation_group_id
                    );
                    if (siblings.length > 0) {
                      return (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-zinc-500 dark:text-[#828bb8]">
                            {t('admin.linkedTranslations', 'Bản dịch liên kết:')}
                          </span>
                          {siblings.map((sib) => (
                            <button
                              key={sib.id}
                              type="button"
                              onClick={() => handleOpenEditModal(sib)}
                              className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium rounded bg-white dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-800 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
                            >
                              <span className="uppercase font-bold text-blue-600 dark:text-[#7aa2f7]">
                                {sib.language || sib.lang || 'vi'}
                              </span>
                              <span className="truncate max-w-[180px]">{sib.title}</span>
                              <span className="text-[10px] text-zinc-400 dark:text-[#828bb8]">({sib.status})</span>
                            </button>
                          ))}
                        </div>
                      );
                    }
                    return null;
                  })()}

                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-medium text-zinc-600 dark:text-[#828bb8] whitespace-nowrap">
                      {t('admin.translationGroupId', 'Translation Group ID')}:
                    </label>
                    <input
                      type="text"
                      value={newPost.translation_group_id || ''}
                      onChange={(e) => setNewPost({ ...newPost, translation_group_id: e.target.value })}
                      placeholder={t('admin.translationGroupPlaceholder', 'Nhập ID nhóm bản dịch để liên kết...')}
                      className="flex-1 text-xs px-2.5 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-mono focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>
                </div>
              )}

              {/* Phân quyền truy cập (Visibility & Exclude) */}
              <div className="p-4 rounded bg-zinc-50 dark:bg-[#1e202f] border border-zinc-300 dark:border-[#292e42] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 dark:text-[#828bb8] mb-1 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                        <span>{lang === 'en' ? 'Post Visibility' : 'Quyền truy cập (Post Visibility)'}</span>
                      </span>
                      <span className="text-[10px] text-zinc-400 dark:text-[#828bb8] font-normal">Stealth Mode</span>
                    </label>
                    <select
                      value={newPost.visibility}
                      onChange={(e) => setNewPost({ ...newPost, visibility: e.target.value })}
                      className="w-full text-xs p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-medium focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    >
                      <option value="public">{lang === 'en' ? '🌐 Public (Everyone)' : '🌐 Công khai (Public - Mọi người)'}</option>
                      <option value="logged_in">{lang === 'en' ? '🔒 Logged-in Members' : '🔒 Thành viên đăng nhập (Logged-in)'}</option>
                      <option value="role">{lang === 'en' ? '⭐ By Roles' : '⭐ Theo vai trò (Roles)'}</option>
                      <option value="custom">{lang === 'en' ? '👤 Specific Users (Whitelist)' : '👤 Chỉ định người dùng (Whitelist cụ thể)'}</option>
                      <option value="unlisted">{lang === 'en' ? '🔗 Unlisted (Link only)' : '🔗 Không công khai (Unlisted - Chỉ ai có link)'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 dark:text-[#828bb8] mb-1 flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                      <span>{lang === 'en' ? 'Assign to Series' : 'Gán vào Series (Lộ trình)'}</span>
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={newPost.series_id || ''}
                        onChange={(e) => setNewPost({ ...newPost, series_id: e.target.value })}
                        className="col-span-2 text-xs p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-medium focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                      >
                        <option value="">{lang === 'en' ? '-- No Series --' : '-- Không gán Series --'}</option>
                        {seriesList.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        value={newPost.order_index}
                        onChange={(e) => setNewPost({ ...newPost, order_index: e.target.value })}
                        placeholder={lang === 'en' ? 'Order #' : 'Thứ tự #'}
                        className="text-xs p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-mono font-bold text-center focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                      />
                    </div>
                  </div>
                </div>

                {/* Role Checklist when visibility === 'role' */}
                {newPost.visibility === 'role' && (
                  <div className="pt-2 border-t border-zinc-300 dark:border-[#292e42] space-y-1.5">
                    <span className="text-[11px] font-medium text-zinc-500 dark:text-[#828bb8]">{lang === 'en' ? 'Select allowed roles:' : 'Chọn vai trò được phép đọc:'}</span>
                    <div className="flex gap-4">
                      {['admin', 'user'].map((r) => (
                        <label key={r} className="inline-flex items-center gap-1.5 text-xs text-zinc-800 dark:text-[#c0caf5] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={newPost.allowed_roles.includes(r)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setNewPost({
                                ...newPost,
                                allowed_roles: checked
                                  ? [...newPost.allowed_roles, r]
                                  : newPost.allowed_roles.filter((role) => role !== r)
                              });
                            }}
                            className="rounded-sm border-zinc-300 dark:border-[#292e42] text-blue-600 dark:accent-[#7aa2f7]"
                          />
                          <span className="capitalize">{r}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {/* Whitelist Users Picker when visibility === 'custom' */}
                {newPost.visibility === 'custom' && (
                  <div className="pt-2 border-t border-zinc-300 dark:border-[#292e42] space-y-2">
                    <span className="text-[11px] font-medium text-zinc-500 dark:text-[#828bb8]">{lang === 'en' ? 'Select users (Whitelist):' : 'Chọn người dùng (Whitelist cụ thể):'}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {newPost.allowed_user_ids.map((uid) => {
                        const u = allUsersList.find((usr) => usr.id === uid) || { id: uid, username: `ID #${uid}` };
                        return (
                          <span
                            key={uid}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] bg-blue-50 text-blue-700 dark:bg-[#7aa2f7]/15 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40"
                          >
                            <span>{u.username}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setNewPost({
                                  ...newPost,
                                  allowed_user_ids: newPost.allowed_user_ids.filter((id) => id !== uid)
                                });
                              }}
                              className="hover:text-red-600 dark:hover:text-[#f7768e] font-bold ml-0.5"
                            >
                              ×
                            </button>
                          </span>
                        );
                      })}
                      {newPost.allowed_user_ids.length === 0 && (
                        <span className="text-[11px] text-amber-700 dark:text-[#e0af68] italic">{lang === 'en' ? 'No users selected.' : 'Chưa chọn user nào.'}</span>
                      )}
                    </div>
                    <div className="space-y-1">
                      <input
                        type="text"
                        placeholder={lang === 'en' ? 'Search username or email...' : 'Tìm username hoặc email...'}
                        value={userSearchQuery}
                        onChange={(e) => setUserSearchQuery(e.target.value)}
                        className="w-full text-xs p-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                      />
                      {userSearchQuery.trim() && (
                        <div className="max-h-24 overflow-y-auto divide-y divide-zinc-200 dark:divide-[#292e42] border border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#1a1b26] text-xs">
                          {allUsersList
                            .filter(
                              (u) =>
                                !newPost.allowed_user_ids.includes(u.id) &&
                                (u.username?.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
                                 u.email?.toLowerCase().includes(userSearchQuery.toLowerCase()))
                            )
                            .slice(0, 5)
                            .map((u) => (
                              <div
                                key={u.id}
                                onClick={() => {
                                  setNewPost({
                                    ...newPost,
                                    allowed_user_ids: [...newPost.allowed_user_ids, u.id]
                                  });
                                  setUserSearchQuery('');
                                }}
                                className="p-1.5 hover:bg-zinc-100 dark:hover:bg-[#24283b] cursor-pointer flex items-center justify-between"
                              >
                                <span className="font-medium text-zinc-900 dark:text-[#c0caf5]">{u.username}</span>
                                <span className="text-[10px] text-zinc-500 dark:text-[#828bb8]">{u.email}</span>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Exclude Users Picker */}
                <div className="pt-2 border-t border-zinc-300 dark:border-[#292e42] space-y-2">
                  <label className="block text-[11px] font-semibold text-rose-700 dark:text-[#f7768e] flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <UserX className="w-3.5 h-3.5" />
                      <span>{lang === 'en' ? 'Exclude Users' : 'Loại trừ người dùng (Exclude Users)'}</span>
                    </span>
                    <span className="text-[10px] text-zinc-500 dark:text-[#828bb8] font-normal">{lang === 'en' ? 'Block guests & specific users' : 'Chặn khách & User chỉ định'}</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {newPost.excluded_user_ids.map((uid) => {
                      const u = allUsersList.find((usr) => usr.id === uid) || { id: uid, username: `ID #${uid}` };
                      return (
                        <span
                          key={uid}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] bg-rose-50 text-rose-700 dark:bg-[#f7768e]/15 dark:text-[#f7768e] border border-rose-300 dark:border-[#f7768e]/40"
                        >
                          <UserX className="w-3 h-3 text-rose-600 dark:text-[#f7768e]" />
                          <span>{u.username}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setNewPost({
                                ...newPost,
                                excluded_user_ids: newPost.excluded_user_ids.filter((id) => id !== uid)
                              });
                            }}
                            className="hover:text-red-700 dark:hover:text-white font-bold ml-0.5"
                          >
                            ×
                          </button>
                        </span>
                      );
                    })}
                    {newPost.excluded_user_ids.length === 0 ? (
                      <span className="text-[10px] text-zinc-500 dark:text-[#828bb8] italic">{lang === 'en' ? 'No users excluded.' : 'Không có người dùng nào bị loại trừ.'}</span>
                    ) : (
                      <p className="w-full text-[10px] text-amber-700 dark:text-[#e0af68] italic mt-0.5">
                        {lang === 'en'
                          ? `* Guests without an account and the ${newPost.excluded_user_ids.length} excluded account(s) above will not be able to view this post.`
                          : `* Khách chưa có tài khoản và ${newPost.excluded_user_ids.length} tài khoản trên sẽ không xem được bài viết này.`}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <input
                      type="text"
                      placeholder={lang === 'en' ? 'Add user to exclude (username/email)...' : 'Thêm tài khoản cần loại trừ (username/email)...'}
                      value={excludeSearchQuery}
                      onChange={(e) => setExcludeSearchQuery(e.target.value)}
                      className="w-full text-xs p-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                    {excludeSearchQuery.trim() && (
                      <div className="max-h-24 overflow-y-auto divide-y divide-zinc-200 dark:divide-[#292e42] border border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#1a1b26] text-xs">
                        {allUsersList
                          .filter(
                            (u) =>
                              !newPost.excluded_user_ids.includes(u.id) &&
                              (u.username?.toLowerCase().includes(excludeSearchQuery.toLowerCase()) ||
                               u.email?.toLowerCase().includes(excludeSearchQuery.toLowerCase()))
                          )
                          .slice(0, 5)
                          .map((u) => (
                            <div
                              key={u.id}
                              onClick={() => {
                                setNewPost({
                                  ...newPost,
                                  excluded_user_ids: [...newPost.excluded_user_ids, u.id]
                                });
                                setExcludeSearchQuery('');
                              }}
                              className="p-1.5 hover:bg-rose-50 dark:hover:bg-[#f7768e]/15 cursor-pointer flex items-center justify-between text-rose-700 dark:text-[#f7768e]"
                            >
                              <span className="font-medium">{u.username}</span>
                              <span className="text-[10px] text-zinc-500 dark:text-[#828bb8]">{u.email}</span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Cover Image Upload */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1.5">
                  {t('admin.thumbnail')}
                </label>
                {newPost.thumbnail ? (
                  <div className="relative rounded overflow-hidden border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] group h-36">
                    <img src={newPost.thumbnail} alt="Thumbnail" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white hover:bg-zinc-100 text-zinc-900 text-xs font-semibold cursor-pointer border border-zinc-300 transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{lang === 'en' ? 'Change image' : 'Đổi ảnh'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingThumbnail}
                          onChange={handleThumbnailUpload}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setNewPost({ ...newPost, thumbnail: '' })}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{lang === 'en' ? 'Remove' : 'Xóa'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <label
                    className={`flex flex-col items-center justify-center w-full h-24 border border-dashed rounded cursor-pointer transition-colors ${
                      uploadingThumbnail
                        ? 'border-blue-500 dark:border-[#7aa2f7] bg-blue-50/30 dark:bg-[#7aa2f7]/10 cursor-wait'
                        : 'border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] bg-zinc-50 dark:bg-[#1a1b26]'
                    }`}
                  >
                    {uploadingThumbnail ? (
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="w-5 h-5 text-blue-600 dark:text-[#7aa2f7] animate-spin" />
                        <span className="text-xs text-zinc-500 dark:text-[#828bb8]">{lang === 'en' ? 'Uploading...' : 'Đang tải ảnh...'}</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center p-3 text-center">
                        <Upload className="w-4 h-4 text-zinc-400 dark:text-[#828bb8] mb-1" />
                        <span className="text-xs font-semibold text-zinc-700 dark:text-[#c0caf5]">{lang === 'en' ? 'Upload cover image' : 'Tải ảnh bìa lên'}</span>
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingThumbnail}
                      onChange={handleThumbnailUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* Excerpt */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                  {t('admin.excerpt')}
                </label>
                <textarea
                  rows={2}
                  value={newPost.excerpt}
                  onChange={(e) => setNewPost({ ...newPost, excerpt: e.target.value })}
                  placeholder={lang === 'en' ? 'Brief post summary...' : 'Mô tả tóm tắt nội dung bài viết...'}
                  className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                />
              </div>

              {/* Content Notion / Markdown Editor */}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1.5">
                  {t('admin.content')} (Notion / Markdown) *
                </label>
                <NotionEditor
                  value={newPost.content}
                  onChange={(md) => setNewPost((prev) => ({ ...prev, content: md }))}
                />
              </div>

              {/* English Translation (EN) */}
              <details className="rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50/50 dark:bg-[#1a1b26]/50 p-3.5">
                <summary className="cursor-pointer text-xs font-semibold text-zinc-700 dark:text-[#828bb8] select-none">
                  English Translation (EN) — Optional
                </summary>
                <div className="mt-3 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                      Title (EN)
                    </label>
                    <input
                      type="text"
                      value={newPost.title_en}
                      onChange={(e) => setNewPost({ ...newPost, title_en: e.target.value })}
                      className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                      placeholder="English post title..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                      Excerpt (EN)
                    </label>
                    <textarea
                      rows={2}
                      value={newPost.excerpt_en}
                      onChange={(e) => setNewPost({ ...newPost, excerpt_en: e.target.value })}
                      placeholder="English summary..."
                      className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1.5">
                      Content (EN) (Notion / Markdown)
                    </label>
                    <NotionEditor
                      value={newPost.content_en}
                      onChange={(md) => setNewPost((prev) => ({ ...prev, content_en: md }))}
                    />
                  </div>
                </div>
              </details>

              {/* Modal Footer Controls */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-300 dark:border-[#292e42]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5] text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-[#1e202f] transition-colors"
                >
                  {lang === 'en' ? 'Cancel' : 'Hủy bỏ'}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold transition-colors disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingPostId ? t('admin.btn_update') : t('admin.btn_save')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
