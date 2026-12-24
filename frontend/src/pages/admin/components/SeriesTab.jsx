import React, { useState, useEffect, useMemo } from 'react';
import {
  Layers,
  Plus,
  Trash2,
  BookOpen,
  Clock,
  Upload,
  X,
  Check,
  Search,
  AlertTriangle,
  Lock,
  ChevronDown,
  ChevronUp,
  Video as VideoIcon,
  HelpCircle,
  FileText,
  FolderPlus,
  ArrowUpDown,
  Sparkles,
  Edit3
} from 'lucide-react';
import { seriesService } from '../../../services/seriesService';
import { mediaService } from '../../../services/mediaService';
import { useApp } from '../../../contexts/AppContext';
import PaginationControl from './PaginationControl';

export default function SeriesTab({ allPosts = [], allVideos = [], onSeriesUpdated }) {
  const { t, lang, showToast } = useApp();
  const [seriesList, setSeriesList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [editingSeriesId, setEditingSeriesId] = useState(null);
  const [selectedSeriesDetail, setSelectedSeriesDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Phân trang & Tùy chọn số lượng dòng (pageSize)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Internal tab in edit form: 'info' (Thông tin) | 'curriculum' (Bài học & Lộ trình)
  const [activeFormTab, setActiveFormTab] = useState('info');

  // Main Series Form
  const [seriesForm, setSeriesForm] = useState({
    title: '',
    title_en: '',
    slug: '',
    description: '',
    description_en: '',
    cover_image: '',
    level: 'beginner',
    status: 'updating',
    is_published: true
  });

  // State for Add Item to Curriculum
  const [itemTypeTab, setItemTypeTab] = useState('post'); // 'post' | 'video' | 'placeholder'
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  const [selectedPostId, setSelectedPostId] = useState('');
  const [selectedVideoId, setSelectedVideoId] = useState('');
  const [sectionTitleInput, setSectionTitleInput] = useState('');
  
  // State for adding Placeholder
  const [placeholderData, setPlaceholderData] = useState({
    title: '',
    duration: '5 phút đọc',
    note: '',
    section_title: ''
  });

  const [isSubmittingItem, setIsSubmittingItem] = useState(false);

  useEffect(() => {
    fetchSeries();
  }, []);

  const fetchSeries = async () => {
    setIsLoading(true);
    try {
      const res = await seriesService.getSeriesList();
      const data = res?.data || res;
      setSeriesList(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load series list:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSeriesDetail = async (seriesItem) => {
    setEditingSeriesId(seriesItem.id);
    setLoadingDetail(true);
    setIsModalOpen(true);
    try {
      const res = await seriesService.getSeriesDetail(seriesItem.slug);
      const data = res?.data || res;
      setSelectedSeriesDetail(data);

      setSeriesForm({
        title: data.title || '',
        title_en: data.title_en || '',
        slug: data.slug || '',
        description: data.description || '',
        description_en: data.description_en || '',
        cover_image: data.cover_image || '',
        level: data.level || 'beginner',
        status: data.status || 'updating',
        is_published: data.is_published !== undefined ? !!data.is_published : true
      });
    } catch (err) {
      console.error('Error fetching series detail:', err);
      setSelectedSeriesDetail(seriesItem);
      setSeriesForm({
        title: seriesItem.title || '',
        title_en: seriesItem.title_en || '',
        slug: seriesItem.slug || '',
        description: seriesItem.description || '',
        description_en: seriesItem.description_en || '',
        cover_image: seriesItem.cover_image || '',
        level: seriesItem.level || 'beginner',
        status: seriesItem.status || 'updating',
        is_published: seriesItem.is_published !== undefined ? !!seriesItem.is_published : true
      });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCreateNewSeries = () => {
    setEditingSeriesId(null);
    setSelectedSeriesDetail(null);
    setActiveFormTab('info');
    setIsModalOpen(true);
    setSeriesForm({
      title: '',
      title_en: '',
      slug: '',
      description: '',
      description_en: '',
      cover_image: '',
      level: 'beginner',
      status: 'updating',
      is_published: true
    });
    setSelectedPostId('');
    setSelectedVideoId('');
    setPlaceholderData({ title: '', duration: '5 phút đọc', note: '', section_title: '' });
  };

  const generateSlugFromTitle = (title) => {
    return title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-');
  };

  const handleTitleChange = (val) => {
    setSeriesForm((prev) => ({
      ...prev,
      title: val,
      slug: !editingSeriesId ? generateSlugFromTitle(val) : prev.slug
    }));
  };

  const handleUploadCover = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', 'series');
    try {
      const res = await mediaService.upload(formData);
      const url = res.data?.url || res.url;
      if (url) {
        setSeriesForm((prev) => ({ ...prev, cover_image: url }));
        showToast('Tải ảnh bìa thành công!');
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Lỗi tải ảnh');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveSeries = async (e) => {
    e.preventDefault();
    if (!seriesForm.title.trim()) {
      alert('Vui lòng nhập tên Series!');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        ...seriesForm,
        slug: seriesForm.slug || generateSlugFromTitle(seriesForm.title)
      };

      if (editingSeriesId) {
        await seriesService.updateSeries(editingSeriesId, payload);
        showToast(lang === 'en' ? 'Series updated!' : 'Cập nhật thông tin Series thành công!');
      } else {
        const res = await seriesService.createSeries(payload);
        const created = res?.data || res;
        showToast(lang === 'en' ? 'Series created!' : 'Tạo Series mới thành công!');
        if (created?.id) {
          fetchSeriesDetail(created);
        }
      }
      fetchSeries();
      if (onSeriesUpdated) onSeriesUpdated();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Lỗi khi lưu Series');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteSeries = async (id, title, e) => {
    if (e) e.stopPropagation();
    const confirmName = window.prompt(
      `CẢNH BÁO: Bạn đang xóa Series "${title}".\nCác bài viết và video bên trong sẽ KHÔNG bị xóa mà chỉ được gỡ liên kết series.\n\nVui lòng nhập đúng tên Series để xác nhận xóa:`
    );
    if (confirmName !== title) {
      if (confirmName !== null) alert('Tên không khớp. Đã hủy xóa.');
      return;
    }

    try {
      await seriesService.deleteSeries(id);
      showToast(lang === 'en' ? 'Series deleted!' : 'Đã xóa Series thành công!');
      if (editingSeriesId === id) {
        setIsModalOpen(false);
      }
      fetchSeries();
      if (onSeriesUpdated) onSeriesUpdated();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Lỗi xóa Series');
    }
  };

  // Get current assigned IDs in series
  const currentItems = selectedSeriesDetail?.items || [];

  const assignedPostIds = useMemo(() => {
    return currentItems.filter(it => it.item_type === 'post' && it.item_id).map(it => it.item_id);
  }, [currentItems]);

  const assignedVideoIds = useMemo(() => {
    return currentItems.filter(it => it.item_type === 'video' && it.item_id).map(it => it.item_id);
  }, [currentItems]);

  // Filter available posts & videos
  const availablePosts = useMemo(() => {
    return allPosts.filter(p => !assignedPostIds.includes(p.id));
  }, [allPosts, assignedPostIds]);

  const availableVideos = useMemo(() => {
    return allVideos.filter(v => !assignedVideoIds.includes(v.id));
  }, [allVideos, assignedVideoIds]);

  // Filtered lists for selector
  const filteredAvailablePosts = useMemo(() => {
    if (!itemSearchQuery.trim()) return availablePosts;
    const q = itemSearchQuery.toLowerCase();
    return availablePosts.filter(p => p.title.toLowerCase().includes(q));
  }, [availablePosts, itemSearchQuery]);

  const filteredAvailableVideos = useMemo(() => {
    if (!itemSearchQuery.trim()) return availableVideos;
    const q = itemSearchQuery.toLowerCase();
    return availableVideos.filter(v => v.title.toLowerCase().includes(q));
  }, [availableVideos, itemSearchQuery]);

  // Add Item (Post, Video, or Placeholder)
  const handleAddItem = async () => {
    if (!editingSeriesId) return;
    setIsSubmittingItem(true);
    try {
      let payload = {
        item_type: itemTypeTab,
        section_title: sectionTitleInput.trim()
      };

      if (itemTypeTab === 'post') {
        if (!selectedPostId) {
          alert('Vui lòng chọn bài viết!');
          setIsSubmittingItem(false);
          return;
        }
        const post = allPosts.find(p => p.id === Number(selectedPostId));
        payload.item_id = Number(selectedPostId);
        payload.title_override = post?.title || '';
        payload.duration = `${post?.reading_time || 5} phút đọc`;
      } else if (itemTypeTab === 'video') {
        if (!selectedVideoId) {
          alert('Vui lòng chọn video!');
          setIsSubmittingItem(false);
          return;
        }
        const vid = allVideos.find(v => v.id === Number(selectedVideoId));
        payload.item_id = Number(selectedVideoId);
        payload.title_override = vid?.title || '';
        payload.duration = vid?.duration || '10:00';
      } else if (itemTypeTab === 'placeholder') {
        if (!placeholderData.title.trim()) {
          alert(lang === 'en' ? 'Please enter the planned lesson title!' : 'Vui lòng nhập tiêu đề bài học dự kiến!');
          setIsSubmittingItem(false);
          return;
        }
        payload.title_override = placeholderData.title.trim();
        payload.duration = placeholderData.duration.trim() || '5 phút đọc';
        payload.note = placeholderData.note.trim();
        if (placeholderData.section_title.trim()) {
          payload.section_title = placeholderData.section_title.trim();
        }
      }

      const res = await seriesService.addItem(editingSeriesId, payload);
      const updated = res?.data || res;
      setSelectedSeriesDetail(updated);

      // Reset form fields
      setSelectedPostId('');
      setSelectedVideoId('');
      setItemSearchQuery('');
      setPlaceholderData({ title: '', duration: '5 phút đọc', note: '', section_title: '' });
      showToast('Đã thêm vào lộ trình học tập!');
      fetchSeries();
      if (onSeriesUpdated) onSeriesUpdated();
    } catch (err) {
      alert(err.response?.data?.message || err.message || (lang === 'en' ? 'Failed to add lesson' : 'Lỗi thêm bài học'));
    } finally {
      setIsSubmittingItem(false);
    }
  };

  // Remove Item from Series
  const handleRemoveItem = async (itemId, title) => {
    if (!window.confirm(`Gỡ mục "${title}" khỏi chuỗi {lang === 'en' ? 'lessons' : 'bài học'}?\n(Bài viết / Video gốc sẽ không bị xóa)`)) {
      return;
    }
    try {
      const res = await seriesService.removeItem(editingSeriesId, itemId);
      const updated = res?.data || res;
      setSelectedSeriesDetail(updated);
      showToast('Đã gỡ mục khỏi Series!');
      fetchSeries();
      if (onSeriesUpdated) onSeriesUpdated();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Lỗi gỡ mục');
    }
  };

  // Move Item Up / Down
  const handleMoveItem = async (index, direction) => {
    const items = [...currentItems];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;

    // Swap
    const temp = items[index];
    items[index] = items[targetIndex];
    items[targetIndex] = temp;

    // Build payload
    const payloadItems = items.map((it, idx) => ({
      id: it.id,
      position: idx + 1,
      section_title: it.section_title || ''
    }));

    try {
      // Optimistic update
      setSelectedSeriesDetail(prev => ({ ...prev, items }));
      const res = await seriesService.reorderItems(editingSeriesId, payloadItems);
      const updated = res?.data || res;
      setSelectedSeriesDetail(updated);
      showToast('Đã cập nhật thứ tự lộ trình!');
      fetchSeries();
      if (onSeriesUpdated) onSeriesUpdated();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Lỗi sắp xếp');
      fetchSeriesDetail(selectedSeriesDetail);
    }
  };

  // Filter series list
  const filteredSeries = useMemo(() => {
    if (!searchFilter.trim()) return seriesList;
    const q = searchFilter.toLowerCase();
    return seriesList.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        (s.description && s.description.toLowerCase().includes(q))
    );
  }, [seriesList, searchFilter]);

  // Reset trang 1 khi lọc hoặc đổi pageSize
  useEffect(() => {
    setCurrentPage(1);
  }, [searchFilter, pageSize]);

  // Dữ liệu phân trang
  const paginatedSeries = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredSeries.slice(start, start + pageSize);
  }, [filteredSeries, currentPage, pageSize]);

  return (
    <div className="space-y-4 font-mono animate-fade-in">
      {/* Header & Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-300 dark:border-[#292e42]">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2">
            <Layers className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
            <span>{lang === 'en' ? 'Learning Paths & Series' : 'Lộ Trình & Series'}</span>
            <span className="text-xs px-2 py-0.5 rounded-sm border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] text-zinc-700 dark:text-[#7aa2f7] font-bold">
              [{filteredSeries.length}]
            </span>
          </h2>
          <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-0.5">
            // Nhấp trực tiếp vào series để mở popup quản lý nội dung & lộ trình học tập.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder={lang === 'en' ? 'Search series, slug...' : 'Tìm series, slug...'}
              className="text-xs pl-8 pr-7 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] w-48 sm:w-60"
            />
            {searchFilter && (
              <button
                onClick={() => setSearchFilter('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-[#828bb8] hover:text-zinc-700 dark:hover:text-[#c0caf5]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            onClick={handleCreateNewSeries}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'en' ? 'Create New' : 'Tạo mới'}</span>
          </button>
        </div>
      </div>

      {/* Series Full-Width List */}
      <div className="border border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#24283b] overflow-hidden divide-y divide-zinc-200 dark:divide-[#292e42]">
        <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] flex items-center justify-between">
          <span>$ ls -la series/</span>
          <span>[{filteredSeries.length} records]</span>
        </div>

        {filteredSeries.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 dark:text-[#828bb8] space-y-2">
            <Layers className="w-10 h-10 mx-auto text-zinc-400 dark:text-[#828bb8] stroke-1" />
            <p className="text-xs font-medium">{lang === 'en' ? '[empty] No matching Series found.' : '[empty] Chưa có Series nào phù hợp.'}</p>
          </div>
        ) : (
          paginatedSeries.map((s) => (
            <div
              key={s.id}
              onClick={() => fetchSeriesDetail(s)}
              className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-zinc-50 dark:hover:bg-[#1e202f]/70 cursor-pointer transition-colors group"
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <div className="w-14 h-14 rounded overflow-hidden bg-zinc-100 dark:bg-[#1a1b26] shrink-0 border border-zinc-300 dark:border-[#292e42] flex items-center justify-center">
                  {s.cover_image ? (
                    <img src={s.cover_image} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Layers className="w-6 h-6 text-zinc-400 dark:text-[#828bb8]" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className={`inline-block w-2 h-2 rounded-full ${s.is_published ? 'bg-emerald-600 dark:bg-[#9ece6a]' : 'bg-zinc-400 dark:bg-[#828bb8]'}`} />
                    <h3 className="font-bold text-sm text-zinc-900 dark:text-[#c0caf5] truncate group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors">
                      {s.title}
                    </h3>
                    <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-700 dark:text-[#828bb8] capitalize">
                      {s.level || 'beginner'}
                    </span>
                    <span className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40">
                      {s.status === 'completed' ? (lang === 'en' ? 'Completed' : 'Hoàn thành') : s.status === 'upcoming' ? (lang === 'en' ? 'Upcoming' : 'Sắp ra mắt') : (lang === 'en' ? 'In Progress' : 'Đang cập nhật')}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-[#828bb8] font-medium">
                    <span className="font-mono text-zinc-500 dark:text-[#828bb8]">/{s.slug}</span>
                    <span>•</span>
                    <span className="text-blue-600 dark:text-[#7aa2f7] font-semibold">
                      {s.total_items ?? (s.all_posts?.length || s.posts?.length || 0)} {lang === 'en' ? 'lessons' : 'bài học'}
                    </span>
                    <span>•</span>
                    <span>{s.total_duration_minutes ? `${s.total_duration_minutes} ${lang === 'en' ? 'mins' : 'phút'}` : (lang === 'en' ? 'No duration' : 'Chưa có thời lượng')}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => fetchSeriesDetail(s)}
                  className="px-2.5 py-1.5 rounded text-xs font-semibold text-blue-600 dark:text-[#7aa2f7] hover:bg-blue-50 dark:hover:bg-[#7aa2f7]/15 border border-blue-300 dark:border-[#7aa2f7]/40 transition-colors flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Edit' : 'Sửa'}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => handleDeleteSeries(s.id, s.title, e)}
                  className="p-1.5 text-red-600 dark:text-[#f7768e] rounded hover:bg-red-50 dark:hover:bg-[#f7768e]/15 transition-colors border border-red-300 dark:border-[#f7768e]/40"
                  title={lang === 'en' ? 'Delete Series' : 'Xóa Series'}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}

        {/* Thanh Điều Hướng Phân Trang */}
        <PaginationControl
          currentPage={currentPage}
          pageSize={pageSize}
          totalItems={filteredSeries.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="series"
          itemLabelEn="series"
        />
      </div>

      {/* POPUP MODAL FOR CREATE / EDIT SERIES */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 animate-fade-in">
          <div className="bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#7aa2f7]/60 rounded w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-scale-up font-mono">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f]">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded border border-blue-300 dark:border-[#7aa2f7]/40 bg-blue-50 dark:bg-[#7aa2f7]/15 flex items-center justify-center text-blue-600 dark:text-[#7aa2f7]">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {editingSeriesId ? (lang === 'en' ? 'Edit Series' : 'Chỉnh Sửa Series') : (lang === 'en' ? 'Create New Series' : 'Tạo Series Mới')}
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-[#828bb8]">
                    {editingSeriesId ? `$ edit series --target="${seriesForm.title || editingSeriesId}"` : '$ new series --init'}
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

            {/* Modal Sub-Header Tabs */}
            <div className="flex items-center gap-4 px-5 pt-3 border-b border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26]">
              <button
                type="button"
                onClick={() => setActiveFormTab('info')}
                className={`pb-2.5 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
                  activeFormTab === 'info'
                    ? 'border-blue-600 dark:border-[#7aa2f7] text-blue-600 dark:text-[#7aa2f7]'
                    : 'border-transparent text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'Series Info' : 'Thông tin Series'}</span>
              </button>

              {editingSeriesId && (
                <button
                  type="button"
                  onClick={() => setActiveFormTab('curriculum')}
                  className={`pb-2.5 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
                    activeFormTab === 'curriculum'
                      ? 'border-blue-600 dark:border-[#7aa2f7] text-blue-600 dark:text-[#7aa2f7]'
                      : 'border-transparent text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? `Curriculum (${currentItems.length})` : `Lộ trình học (${currentItems.length})`}</span>
                </button>
              )}
            </div>

            {/* Modal Content */}
            <div className="overflow-y-auto flex-1 p-5 sm:p-6">
              {/* TAB 1: FORM THÔNG TIN SERIES */}
              {activeFormTab === 'info' && (
                <form onSubmit={handleSaveSeries} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                      {lang === 'en' ? 'Series Title (VI) *' : 'Tên Series (Lộ trình học) *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={seriesForm.title}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      placeholder={lang === 'en' ? 'e.g. Python Flask Web Development A-Z' : 'VD: Lộ trình Xây dựng Web Python Flask từ A-Z'}
                      className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                      {lang === 'en' ? 'Title (EN)' : 'Tên Series (EN)'}
                    </label>
                    <input
                      type="text"
                      value={seriesForm.title_en}
                      onChange={(e) => setSeriesForm({ ...seriesForm, title_en: e.target.value })}
                      placeholder={lang === 'en' ? 'English title (optional)' : 'Tiêu đề tiếng Anh (tùy chọn)'}
                      className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                      {lang === 'en' ? 'Slug (URL)' : 'Đường dẫn Slug (URL)'}
                    </label>
                    <input
                      type="text"
                      required
                      value={seriesForm.slug}
                      onChange={(e) => setSeriesForm({ ...seriesForm, slug: e.target.value })}
                      placeholder="xay-dung-web-flask-tu-a-z"
                      className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] font-mono text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                    {editingSeriesId && (
                      <p className="text-[11px] text-amber-700 dark:text-[#e0af68] mt-1 flex items-center gap-1 font-medium">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{lang === 'en' ? 'Changing the slug may break existing post links.' : 'Đổi slug có thể làm hỏng các liên kết bài viết cũ.'}</span>
                      </p>
                    )}
                  </div>

                  {/* Level & Status */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                        {lang === 'en' ? 'Level' : 'Mức độ'}
                      </label>
                      <div className="relative">
                        <select
                          value={seriesForm.level}
                          onChange={(e) => setSeriesForm({ ...seriesForm, level: e.target.value })}
                          className="w-full appearance-none text-xs p-2.5 pr-8 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] cursor-pointer"
                        >
                          <option value="beginner">{lang === 'en' ? 'Beginner' : 'Cơ bản'}</option>
                          <option value="intermediate">{lang === 'en' ? 'Intermediate' : 'Trung cấp'}</option>
                          <option value="advanced">{lang === 'en' ? 'Advanced' : 'Chuyên sâu'}</option>
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-zinc-400 dark:text-[#828bb8] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                        {lang === 'en' ? 'Status' : 'Trạng thái'}
                      </label>
                      <div className="relative">
                        <select
                          value={seriesForm.status}
                          onChange={(e) => setSeriesForm({ ...seriesForm, status: e.target.value })}
                          className="w-full appearance-none text-xs p-2.5 pr-8 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] cursor-pointer"
                        >
                          <option value="updating">{lang === 'en' ? 'Updating' : 'Đang cập nhật'}</option>
                          <option value="completed">{lang === 'en' ? 'Completed' : 'Đã hoàn thành'}</option>
                          <option value="upcoming">{lang === 'en' ? 'Upcoming' : 'Sắp ra mắt'}</option>
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-zinc-400 dark:text-[#828bb8] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  {/* Public switch */}
                  <div className="flex items-center justify-between p-3.5 rounded bg-zinc-50 dark:bg-[#1e202f] border border-zinc-300 dark:border-[#292e42]">
                    <div>
                      <span className="text-xs font-bold text-zinc-900 dark:text-[#c0caf5] block">
                        {lang === 'en' ? 'Public visibility' : 'Hiển thị công khai'}
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-[#828bb8] block mt-0.5">
                        {seriesForm.is_published
                          ? (lang === 'en' ? 'Visible to readers on the Series page' : 'Hiển thị cho độc giả xem trên trang Series')
                          : (lang === 'en' ? 'Hidden from public Series page' : 'Tạm ẩn Series khỏi trang công khai')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSeriesForm({ ...seriesForm, is_published: !seriesForm.is_published })}
                      className={`relative inline-flex h-5 w-9 items-center rounded-sm border transition-colors focus:outline-none ${
                        seriesForm.is_published
                          ? 'bg-blue-600 border-blue-600 dark:bg-[#7aa2f7] dark:border-[#7aa2f7]'
                          : 'bg-zinc-300 border-zinc-400 dark:bg-[#1a1b26] dark:border-[#292e42]'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-sm bg-white dark:bg-[#1a1b26] transition-transform ${
                          seriesForm.is_published ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                      {lang === 'en' ? 'Description (VI)' : 'Mô tả lộ trình học tập'}
                    </label>
                    <textarea
                      rows={2}
                      value={seriesForm.description}
                      onChange={(e) => setSeriesForm({ ...seriesForm, description: e.target.value })}
                      placeholder={lang === 'en' ? 'Vietnamese description...' : 'Chuỗi bài viết hướng dẫn...'}
                      className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                      {lang === 'en' ? 'Description (EN)' : 'Mô tả (EN)'}
                    </label>
                    <textarea
                      rows={2}
                      value={seriesForm.description_en}
                      onChange={(e) => setSeriesForm({ ...seriesForm, description_en: e.target.value })}
                      placeholder={lang === 'en' ? 'English description (optional)...' : 'Mô tả tiếng Anh (tùy chọn)...'}
                      className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>

                  {/* Cover image (compact 16:9) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-zinc-700 dark:text-[#828bb8]">
                        {lang === 'en' ? 'Series Cover Image (16:9)' : 'Ảnh bìa Series (16:9)'}
                      </label>
                      {seriesForm.cover_image && (
                        <label className="text-xs text-blue-600 dark:text-[#7aa2f7] font-semibold cursor-pointer hover:underline">
                          {lang === 'en' ? 'Change image' : 'Đổi ảnh'}
                          <input type="file" accept="image/*" onChange={handleUploadCover} className="hidden" />
                        </label>
                      )}
                    </div>

                    {seriesForm.cover_image ? (
                      <div className="relative group rounded overflow-hidden border border-zinc-300 dark:border-[#292e42] aspect-video max-h-48 bg-zinc-100 dark:bg-[#1a1b26]">
                        <img src={seriesForm.cover_image} alt="Cover" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          <label className="cursor-pointer px-3 py-1.5 rounded bg-white hover:bg-zinc-100 text-zinc-900 text-xs font-bold border border-zinc-300 transition-colors">
                            {lang === 'en' ? 'Change image' : 'Đổi ảnh'}
                            <input type="file" accept="image/*" onChange={handleUploadCover} className="hidden" />
                          </label>
                          <button
                            type="button"
                            onClick={() => setSeriesForm({ ...seriesForm, cover_image: '' })}
                            className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{lang === 'en' ? 'Remove' : 'Xóa'}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="border border-dashed border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] rounded p-4 flex flex-col items-center justify-center gap-1.5 cursor-pointer bg-zinc-50 dark:bg-[#1a1b26] transition-colors">
                        <Upload className="w-5 h-5 text-zinc-400 dark:text-[#828bb8]" />
                        <span className="text-xs font-semibold text-zinc-700 dark:text-[#c0caf5]">
                          {isUploading
                            ? (lang === 'en' ? 'Uploading...' : 'Đang tải lên...')
                            : (lang === 'en' ? 'Select or drag & drop cover image' : 'Chọn hoặc kéo thả ảnh bìa')}
                        </span>
                        <input type="file" accept="image/*" onChange={handleUploadCover} className="hidden" disabled={isUploading} />
                      </label>
                    )}
                  </div>

                  {/* Action Footer */}
                  <div className="pt-3 border-t border-zinc-300 dark:border-[#292e42] flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="px-4 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1e202f] transition-colors"
                    >
                      {lang === 'en' ? 'Cancel' : 'Hủy bỏ'}
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="px-5 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      {isSaving
                        ? (lang === 'en' ? 'Saving...' : 'Đang lưu...')
                        : editingSeriesId
                        ? (lang === 'en' ? 'Save Series Info' : 'Lưu Thông Tin Series')
                        : (lang === 'en' ? 'Create Series' : 'Tạo Series Mới')}
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 2: QUẢN LÝ LỘ TRÌNH (POSTS + VIDEOS + DỰ KIẾN) */}
              {editingSeriesId && activeFormTab === 'curriculum' && (
                <div className="space-y-6">
                  {/* Box Thêm {lang === 'en' ? 'lessons' : 'bài học'} mới */}
                  <div className="p-4 rounded bg-zinc-50 dark:bg-[#1e202f] border border-zinc-300 dark:border-[#292e42] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 dark:text-[#c0caf5] uppercase tracking-wider flex items-center gap-1.5">
                        <Plus className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
                        <span>{lang === 'en' ? 'Add Item to Curriculum' : 'Thêm mục vào lộ trình'}</span>
                      </span>

                      {/* Switcher: Bài viết | Video | Dự kiến */}
                      <div className="inline-flex rounded border border-zinc-300 dark:border-[#292e42] p-0.5 bg-zinc-200/70 dark:bg-[#1a1b26] text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setItemTypeTab('post')}
                          className={`px-2.5 py-1 rounded-sm transition-colors flex items-center gap-1 ${
                            itemTypeTab === 'post'
                              ? 'bg-white dark:bg-[#24283b] text-blue-600 dark:text-[#7aa2f7] border border-zinc-300 dark:border-[#292e42]'
                              : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                          }`}
                        >
                          <FileText className="w-3 h-3" />
                          <span>{lang === 'en' ? 'Post' : 'Bài viết'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setItemTypeTab('video')}
                          className={`px-2.5 py-1 rounded-sm transition-colors flex items-center gap-1 ${
                            itemTypeTab === 'video'
                              ? 'bg-white dark:bg-[#24283b] text-blue-600 dark:text-[#7aa2f7] border border-zinc-300 dark:border-[#292e42]'
                              : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                          }`}
                        >
                          <VideoIcon className="w-3 h-3" />
                          <span>Video</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setItemTypeTab('placeholder')}
                          className={`px-2.5 py-1 rounded-sm transition-colors flex items-center gap-1 ${
                            itemTypeTab === 'placeholder'
                              ? 'bg-white dark:bg-[#24283b] text-amber-700 dark:text-[#e0af68] border border-zinc-300 dark:border-[#292e42]'
                              : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                          }`}
                        >
                          <Lock className="w-3 h-3" />
                          <span>{lang === 'en' ? 'Upcoming' : 'Dự kiến'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Tùy chọn Tên phần / Section Header */}
                    <div>
                      <label className="block text-[11px] font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                        {lang === 'en' ? 'Section (Optional)' : 'Thuộc phần (Tùy chọn)'}
                      </label>
                      <input
                        type="text"
                        value={sectionTitleInput}
                        onChange={(e) => setSectionTitleInput(e.target.value)}
                        placeholder={lang === 'en' ? 'e.g. Part 1: Fundamentals & Basic Structure' : 'VD: Phần 1: Nền tảng & Cấu trúc cơ bản'}
                        className="w-full text-xs p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                      />
                    </div>

                    {/* Form theo Loại mục */}
                    {itemTypeTab === 'post' && (
                      <div className="space-y-2">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#828bb8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={itemSearchQuery}
                            onChange={(e) => setItemSearchQuery(e.target.value)}
                            placeholder={lang === 'en' ? 'Filter unassigned posts...' : 'Lọc bài viết chưa gán...'}
                            className="w-full text-xs pl-8 pr-3 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                          />
                        </div>

                        <select
                          value={selectedPostId}
                          onChange={(e) => setSelectedPostId(e.target.value)}
                          className="w-full text-xs p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                        >
                          <option value="">
                            {lang === 'en'
                              ? `-- Select post (${filteredAvailablePosts.length} available) --`
                              : `-- Chọn bài viết (${filteredAvailablePosts.length} khả dụng) --`}
                          </option>
                          {filteredAvailablePosts.map(p => (
                            <option key={p.id} value={p.id}>
                              {p.title} ({p.reading_time || 5} min)
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {itemTypeTab === 'video' && (
                      <div className="space-y-2">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#828bb8] absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={itemSearchQuery}
                            onChange={(e) => setItemSearchQuery(e.target.value)}
                            placeholder={lang === 'en' ? 'Filter unassigned videos...' : 'Lọc video chưa gán...'}
                            className="w-full text-xs pl-8 pr-3 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                          />
                        </div>

                        <select
                          value={selectedVideoId}
                          onChange={(e) => setSelectedVideoId(e.target.value)}
                          className="w-full text-xs p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                        >
                          <option value="">
                            {lang === 'en'
                              ? `-- Select Video (${filteredAvailableVideos.length} available) --`
                              : `-- Chọn Video (${filteredAvailableVideos.length} khả dụng) --`}
                          </option>
                          {filteredAvailableVideos.map(v => (
                            <option key={v.id} value={v.id}>
                              {v.title} ({v.duration || 'N/A'})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {itemTypeTab === 'placeholder' && (
                      <div className="space-y-2">
                        <div>
                          <input
                            type="text"
                            value={placeholderData.title}
                            onChange={(e) => setPlaceholderData({ ...placeholderData, title: e.target.value })}
                            placeholder={lang === 'en' ? 'Upcoming lesson title *' : 'Tiêu đề bài học dự kiến *'}
                            className="w-full text-xs p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={placeholderData.duration}
                            onChange={(e) => setPlaceholderData({ ...placeholderData, duration: e.target.value })}
                            placeholder={lang === 'en' ? 'Duration (e.g. 15 mins)' : 'Thời lượng (VD: 15 phút)'}
                            className="text-xs p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                          />
                          <input
                            type="text"
                            value={placeholderData.note}
                            onChange={(e) => setPlaceholderData({ ...placeholderData, note: e.target.value })}
                            placeholder={lang === 'en' ? 'Note (e.g. Coming soon)' : 'Ghi chú (VD: Sắp ra mắt)'}
                            className="text-xs p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={isSubmittingItem}
                      onClick={handleAddItem}
                      className="w-full py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      {isSubmittingItem
                        ? (lang === 'en' ? 'Adding...' : 'Đang thêm...')
                        : (lang === 'en' ? '+ Add Item to Curriculum' : '+ Thêm mục vào lộ trình')}
                    </button>
                  </div>

                  {/* Danh sách các bài học hiện tại trong Series */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between pb-2 border-b border-zinc-300 dark:border-[#292e42]">
                      <span className="text-xs font-bold text-zinc-900 dark:text-[#c0caf5]">
                        {lang === 'en' ? `Curriculum Content (${currentItems.length} items)` : `Nội dung lộ trình (${currentItems.length} mục)`}
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-[#828bb8]">
                        {lang === 'en' ? 'Use arrow buttons to reorder' : 'Dùng nút mũi tên để đổi thứ tự'}
                      </span>
                    </div>

                    {currentItems.length === 0 ? (
                      <div className="p-8 text-center border border-dashed border-zinc-300 dark:border-[#292e42] rounded bg-zinc-50 dark:bg-[#1a1b26]">
                        <BookOpen className="w-8 h-8 mx-auto text-zinc-400 dark:text-[#828bb8] stroke-1 mb-1" />
                        <p className="text-xs text-zinc-500 dark:text-[#828bb8]">
                          {lang === 'en' ? 'No lessons in this curriculum yet.' : 'Chưa có bài học nào trong lộ trình này.'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                        {currentItems.map((item, idx, arr) => {
                          const isPost = item.item_type === 'post';
                          const isVideo = item.item_type === 'video';
                          const isPlaceholder = item.item_type === 'placeholder';

                          return (
                            <div
                              key={item.id || idx}
                              className="p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                {/* Up / Down Controls */}
                                <div className="flex flex-col gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMoveItem(idx, -1)}
                                    className="p-0.5 text-zinc-400 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] disabled:opacity-20 rounded-sm hover:bg-zinc-200 dark:hover:bg-[#24283b] transition-colors"
                                    title={lang === 'en' ? 'Move up' : 'Di chuyển lên trên'}
                                  >
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === arr.length - 1}
                                    onClick={() => handleMoveItem(idx, 1)}
                                    className="p-0.5 text-zinc-400 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] disabled:opacity-20 rounded-sm hover:bg-zinc-200 dark:hover:bg-[#24283b] transition-colors"
                                    title={lang === 'en' ? 'Move down' : 'Di chuyển xuống dưới'}
                                  >
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {/* Số thứ tự bước */}
                                <span className="w-6 h-6 rounded-sm bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-zinc-700 dark:text-[#c0caf5] font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                                  {idx + 1}
                                </span>

                                {/* Icon Type */}
                                <span className={`p-1.5 rounded-sm border shrink-0 ${
                                  isPost
                                    ? 'bg-blue-50 text-blue-600 border-blue-300 dark:bg-[#7aa2f7]/15 dark:text-[#7aa2f7] dark:border-[#7aa2f7]/40'
                                    : isVideo
                                    ? 'bg-rose-50 text-rose-600 border-rose-300 dark:bg-[#f7768e]/15 dark:text-[#f7768e] dark:border-[#f7768e]/40'
                                    : 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-[#e0af68]/15 dark:text-[#e0af68] dark:border-[#e0af68]/40'
                                }`}>
                                  {isPost && <FileText className="w-3.5 h-3.5" />}
                                  {isVideo && <VideoIcon className="w-3.5 h-3.5" />}
                                  {isPlaceholder && <Lock className="w-3.5 h-3.5" />}
                                </span>

                                {/* Nội dung item */}
                                <div className="min-w-0 flex-1">
                                  {item.section_title && (
                                    <span className="text-[10px] font-bold text-blue-600 dark:text-[#7aa2f7] block uppercase truncate">
                                      {item.section_title}
                                    </span>
                                  )}
                                  <p className="font-semibold text-zinc-900 dark:text-[#c0caf5] truncate">
                                    {item.title}
                                  </p>
                                  <p className="text-[11px] text-zinc-500 dark:text-[#828bb8] truncate mt-0.5">
                                    <span className="capitalize">{item.item_type}</span> • {item.duration || 'N/A'}
                                    {item.note && ` • ${item.note}`}
                                  </p>
                                </div>
                              </div>

                              {/* Nút Gỡ khỏi series */}
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(item.id, item.title)}
                                className="px-2 py-1 text-red-600 dark:text-[#f7768e] rounded-sm border border-red-300 dark:border-[#f7768e]/40 hover:bg-red-50 dark:hover:bg-[#f7768e]/15 text-[11px] font-semibold transition-colors shrink-0"
                                title={lang === 'en' ? 'Remove from series' : 'Gỡ khỏi chuỗi bài học'}
                              >
                                {lang === 'en' ? 'Remove' : 'Gỡ'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
