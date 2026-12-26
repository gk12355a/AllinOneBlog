import React, { useState, useMemo } from 'react';
import {
  Camera,
  Plus,
  Edit3,
  Trash2,
  ExternalLink,
  Upload,
  X,
  Search,
  Check,
  AlertCircle,
  Image as ImageIcon,
  Calendar,
  Layers,
  ZoomIn,
  Loader2
} from 'lucide-react';
import { mediaApi } from '../../../services/api';
import { useApp } from '../../../contexts/AppContext';
import PaginationControl from './PaginationControl';

export default function AlbumsTab({ albums = [], onAlbumsUpdated }) {
  const { t, lang: currentLang, showToast } = useApp();

  const [selectedAlbumId, setSelectedAlbumId] = useState(null);
  const [selectedAlbumDetail, setSelectedAlbumDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Phân trang & Tùy chọn số lượng dòng (pageSize)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Form state for creating/editing album
  const initialForm = {
    title: '',
    title_en: '',
    slug: '',
    description: '',
    description_en: '',
    cover_image: ''
  };
  const [albumForm, setAlbumForm] = useState(initialForm);

  const [searchFilter, setSearchFilter] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);

  // Photo upload states inside modal
  const [applyWatermark, setApplyWatermark] = useState(true);
  const [uploadQueue, setUploadQueue] = useState([]);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ current: 0, total: 0 });

  // Lightbox preview for photos inside album
  const [previewPhoto, setPreviewPhoto] = useState(null);

  // Filtered albums list
  const filteredAlbums = useMemo(() => {
    if (!searchFilter.trim()) return albums;
    const q = searchFilter.toLowerCase();
    return albums.filter(
      (a) =>
        a.title?.toLowerCase().includes(q) ||
        a.slug?.toLowerCase().includes(q) ||
        (a.description && a.description.toLowerCase().includes(q))
    );
  }, [albums, searchFilter]);

  // Reset trang 1 khi lọc hoặc đổi pageSize
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchFilter, pageSize]);

  // Dữ liệu phân trang
  const paginatedAlbums = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAlbums.slice(start, start + pageSize);
  }, [filteredAlbums, currentPage, pageSize]);

  // Load full album detail (including photos) when an album is selected
  const fetchAlbumDetail = async (album) => {
    setSelectedAlbumId(album.id);
    setLoadingDetail(true);
    setIsModalOpen(true);
    try {
      const res = await mediaApi.getAlbum(album.slug);
      const data = res?.data || res;
      setSelectedAlbumDetail(data);
      setAlbumForm({
        title: data.title || '',
        title_en: data.title_en || '',
        slug: data.slug || '',
        description: data.description || '',
        description_en: data.description_en || '',
        cover_image: data.cover_image || ''
      });
    } catch (err) {
      console.error(err);
      setSelectedAlbumDetail(album);
      setAlbumForm({
        title: album.title || '',
        title_en: album.title_en || '',
        slug: album.slug || '',
        description: album.description || '',
        description_en: album.description_en || '',
        cover_image: album.cover_image || ''
      });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCreateNew = () => {
    setSelectedAlbumId(null);
    setSelectedAlbumDetail(null);
    setAlbumForm(initialForm);
    setUploadQueue([]);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedAlbumId(null);
    setSelectedAlbumDetail(null);
    setAlbumForm(initialForm);
    setUploadQueue([]);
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
    setAlbumForm((prev) => ({
      ...prev,
      title: val,
      slug: selectedAlbumId ? prev.slug : generateSlugFromTitle(val)
    }));
  };

  // Upload Cover Image
  const handleUploadCover = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('apply_watermark', 'false');

    setIsUploadingCover(true);
    try {
      const res = await mediaApi.upload(formData);
      const data = res?.data || res;
      const uploadedUrl = data?.file?.watermarked_url || data?.file?.url || data?.url;
      if (uploadedUrl) {
        setAlbumForm((prev) => ({ ...prev, cover_image: uploadedUrl }));
        if (showToast) showToast(currentLang === 'en' ? 'Cover image uploaded successfully!' : 'Tải ảnh bìa thành công!');
      }
    } catch (err) {
      alert(err.message || (currentLang === 'en' ? 'Error uploading cover image' : 'Lỗi tải ảnh bìa'));
    } finally {
      setIsUploadingCover(false);
    }
  };

  // Save Album (Create or Update)
  const handleSaveAlbum = async (e) => {
    e.preventDefault();
    if (!albumForm.title.trim()) {
      alert(currentLang === 'en' ? 'Please enter an album title!' : 'Vui lòng nhập tiêu đề album!');
      return;
    }

    setIsSaving(true);
    try {
      if (selectedAlbumId) {
        await mediaApi.updateAlbum(selectedAlbumId, albumForm);
        if (showToast) showToast(currentLang === 'en' ? 'Album updated successfully!' : 'Cập nhật album thành công!');
      } else {
        const res = await mediaApi.createAlbum(albumForm);
        const data = res?.data || res;
        setSelectedAlbumId(data.id);
        setSelectedAlbumDetail(data);
        if (showToast) showToast(currentLang === 'en' ? 'Album created! You can now add photos.' : 'Tạo album thành công! Bây giờ bạn có thể thêm ảnh.');
      }
      if (onAlbumsUpdated) onAlbumsUpdated();
    } catch (err) {
      console.error(err);
      alert(err.message || (currentLang === 'en' ? 'Error saving album' : 'Lỗi lưu album'));
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Entire Album
  const handleDeleteAlbum = async (id, title, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(currentLang === 'en'
      ? `Are you sure you want to delete album "${title}" and all photos inside?`
      : `Bạn có chắc chắn muốn xóa album "${title}" và toàn bộ ảnh bên trong?`)) {
      return;
    }

    try {
      await mediaApi.deleteAlbum(id);
      if (selectedAlbumId === id) handleCloseModal();
      if (onAlbumsUpdated) onAlbumsUpdated();
      if (showToast) showToast(currentLang === 'en' ? 'Album deleted!' : 'Đã xóa album!');
    } catch (err) {
      alert(currentLang === 'en' ? 'Error deleting album' : 'Lỗi xóa album');
    }
  };

  // Handle selection of multiple photos to upload into album
  const handleSelectPhotos = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const newItems = files.map((file) => ({
      id: Math.random().toString(36).substring(2, 9),
      file,
      caption: '',
      preview: URL.createObjectURL(file)
    }));

    setUploadQueue((prev) => [...prev, ...newItems]);
    e.target.value = '';
  };

  const removeQueueItem = (id) => {
    setUploadQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const updateQueueCaption = (id, caption) => {
    setUploadQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, caption } : item))
    );
  };

  // Upload queued photos to current album
  const handleStartUploadPhotos = async () => {
    if (!selectedAlbumId) {
      alert(currentLang === 'en' ? 'Please save the Album before uploading photos!' : 'Vui lòng lưu Album trước khi tải ảnh vào!');
      return;
    }
    if (!uploadQueue.length) return;

    setIsUploadingPhotos(true);
    setUploadProgress({ current: 0, total: uploadQueue.length });

    let successCount = 0;
    for (let i = 0; i < uploadQueue.length; i++) {
      const item = uploadQueue[i];
      const formData = new FormData();
      formData.append('file', item.file);
      formData.append('caption', item.caption || '');
      formData.append('apply_watermark', applyWatermark ? 'true' : 'false');

      try {
        await mediaApi.addPhotoToAlbum(selectedAlbumId, formData);
        successCount++;
        setUploadProgress({ current: i + 1, total: uploadQueue.length });
      } catch (err) {
        console.error('Failed to upload photo:', item.file.name, err);
      }
    }

    setIsUploadingPhotos(false);
    setUploadQueue([]);

    // Reload album detail
    const res = await mediaApi.getAlbum(albumForm.slug);
    const data = res?.data || res;
    setSelectedAlbumDetail(data);
    if (onAlbumsUpdated) onAlbumsUpdated();
    if (showToast) showToast(currentLang === 'en'
      ? `Successfully uploaded ${successCount} photo(s)!`
      : `Đã tải lên thành công ${successCount} bức ảnh!`);
  };

  // Delete a photo from album
  const handleDeletePhoto = async (photoId) => {
    if (!window.confirm(currentLang === 'en' ? 'Delete this photo from album?' : 'Xóa ảnh này khỏi album?')) return;
    try {
      await mediaApi.deletePhoto(photoId);
      setSelectedAlbumDetail((prev) => ({
        ...prev,
        photos: (prev.photos || []).filter((p) => p.id !== photoId)
      }));
      if (onAlbumsUpdated) onAlbumsUpdated();
      if (showToast) showToast(currentLang === 'en' ? 'Photo deleted!' : 'Đã xóa ảnh!');
    } catch (err) {
      alert(currentLang === 'en' ? 'Error deleting photo' : 'Lỗi xóa ảnh');
    }
  };

  return (
    <div className="space-y-4 font-mono animate-fade-in">
      {/* Header & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-300 dark:border-[#292e42]">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2">
            <span>{currentLang === 'en' ? 'Photography Albums' : 'Quản Lý Album Nhiếp Ảnh'}</span>
            <span className="text-xs px-2 py-0.5 rounded-sm border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] text-zinc-700 dark:text-[#7aa2f7] font-bold">
              [{filteredAlbums.length}]
            </span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder={currentLang === 'en' ? 'Search album by name, slug...' : 'Tìm album theo tên, slug...'}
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
            onClick={handleCreateNew}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{currentLang === 'en' ? 'New Album' : 'Tạo Album'}</span>
          </button>
        </div>
      </div>

      {/* Albums Full-Width List */}
      <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden divide-y divide-zinc-200 dark:divide-[#292e42]">
        <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] flex items-center justify-between">
          <span>$ ls -la albums/</span>
          <span>[{filteredAlbums.length} records]</span>
        </div>

        {filteredAlbums.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 dark:text-[#828bb8]">
            <Camera className="w-10 h-10 mx-auto stroke-1 mb-2" />
            <p className="text-xs">{currentLang === 'en' ? '[empty] No matching albums found.' : '[empty] Chưa có album nào phù hợp.'}</p>
          </div>
        ) : (
          paginatedAlbums.map((alb) => (
            <div
              key={alb.id}
              onClick={() => fetchAlbumDetail(alb)}
              className="p-4 transition-colors flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between cursor-pointer hover:bg-zinc-50 dark:hover:bg-[#1e202f]/70 group"
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                {/* Cover Thumbnail */}
                {alb.cover_image ? (
                  <div className="w-20 h-14 rounded overflow-hidden shrink-0 border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1a1b26]">
                    <img src={alb.cover_image} alt={alb.title} className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="w-20 h-14 rounded shrink-0 border border-dashed border-zinc-300 dark:border-[#292e42] flex items-center justify-center bg-zinc-50 dark:bg-[#1a1b26] text-zinc-400 dark:text-[#828bb8]">
                    <ImageIcon className="w-6 h-6 stroke-1" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5] truncate group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors">
                    {alb.title}
                  </h3>
                  <p className="text-[11px] font-mono text-zinc-500 dark:text-[#828bb8] truncate mt-0.5">
                    /album/{alb.slug}
                  </p>

                  <div className="flex items-center gap-3 mt-1.5 text-[11px] text-zinc-500 dark:text-[#828bb8]">
                    <span className="flex items-center gap-1 font-semibold text-blue-600 dark:text-[#7aa2f7]">
                      <ImageIcon className="w-3.5 h-3.5" />
                      {alb.photo_count || alb.photos?.length || 0} {currentLang === 'en' ? 'photos' : 'ảnh'}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {alb.created_at ? new Date(alb.created_at).toLocaleDateString() : ''}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0" onClick={(e) => e.stopPropagation()}>
                <a
                  href={`/album/${alb.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-zinc-700 dark:text-[#c0caf5] transition-colors"
                  title={currentLang === 'en' ? 'View public album page' : 'Xem trang album công khai'}
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  onClick={() => fetchAlbumDetail(alb)}
                  className="px-2.5 py-1.5 rounded text-xs font-semibold text-blue-600 dark:text-[#7aa2f7] hover:bg-blue-50 dark:hover:bg-[#7aa2f7]/15 border border-blue-300 dark:border-[#7aa2f7]/40 transition-colors flex items-center gap-1"
                  title={currentLang === 'en' ? 'Edit & manage photos' : 'Chỉnh sửa & quản lý ảnh'}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{currentLang === 'en' ? 'Edit' : 'Sửa'}</span>
                </button>
                <button
                  onClick={(e) => handleDeleteAlbum(alb.id, alb.title, e)}
                  className="p-1.5 rounded border border-red-300 dark:border-[#f7768e]/40 hover:bg-red-50 dark:hover:bg-[#f7768e]/15 text-red-600 dark:text-[#f7768e] transition-colors"
                  title={currentLang === 'en' ? 'Delete album' : 'Xóa album'}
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
          totalItems={filteredAlbums.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="album"
          itemLabelEn="albums"
        />
      </div>

      {/* POPUP MODAL TẠO & CHỈNH SỬA ALBUM + QUẢN LÝ ẢNH */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 animate-fade-in">
          <div className="bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#7aa2f7]/60 rounded w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-scale-up font-mono">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded border border-blue-300 dark:border-[#7aa2f7]/40 bg-blue-50 dark:bg-[#7aa2f7]/15 flex items-center justify-center text-blue-600 dark:text-[#7aa2f7]">
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {selectedAlbumId
                      ? (currentLang === 'en' ? 'Edit Album & Manage Photos' : 'Chỉnh Sửa Album & Quản Lý Ảnh')
                      : (currentLang === 'en' ? 'Create New Photography Album' : 'Tạo Album Nhiếp Ảnh Mới')}
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-[#828bb8]">
                    {selectedAlbumId ? `$ edit album --target="${albumForm.title}"` : '$ new album --init'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                className="p-1.5 text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] rounded border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-white dark:hover:bg-[#1a1b26] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {/* Form Thông tin Album */}
              <form onSubmit={handleSaveAlbum} className="space-y-4 p-4 rounded bg-zinc-50 dark:bg-[#1e202f] border border-zinc-300 dark:border-[#292e42]">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-[#7aa2f7]">
                  {currentLang === 'en' ? '1. Basic Information' : '1. Thông tin cơ bản'}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                      {currentLang === 'en' ? 'Album Title (VI) *' : 'Tiêu đề Album *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={albumForm.title}
                      onChange={(e) => handleTitleChange(e.target.value)}
                      placeholder={currentLang === 'en' ? 'e.g. Tech & Life Conference 2026' : 'VD: Hội thảo Công nghệ & Đời sống 2026'}
                      className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                      Title (EN)
                    </label>
                    <input
                      type="text"
                      value={albumForm.title_en}
                      onChange={(e) => setAlbumForm({ ...albumForm, title_en: e.target.value })}
                      placeholder="e.g. Tech & Life Conference 2026"
                      className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                    {currentLang === 'en' ? 'Slug (URL)' : 'Đường dẫn Slug (URL)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={albumForm.slug}
                    onChange={(e) => setAlbumForm({ ...albumForm, slug: e.target.value })}
                    placeholder="khoanh-khac-hoi-thao-2026"
                    className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] font-mono text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                      {currentLang === 'en' ? 'Description (VI)' : 'Mô tả Album'}
                    </label>
                    <textarea
                      rows={2}
                      value={albumForm.description}
                      onChange={(e) => setAlbumForm({ ...albumForm, description: e.target.value })}
                      placeholder={currentLang === 'en' ? 'Describe the event, location, or theme...' : 'Mô tả sự kiện, địa điểm hoặc chủ đề của album...'}
                      className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1">
                      Description (EN)
                    </label>
                    <textarea
                      rows={2}
                      value={albumForm.description_en}
                      onChange={(e) => setAlbumForm({ ...albumForm, description_en: e.target.value })}
                      placeholder="English description..."
                      className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>
                </div>

                {/* Ảnh bìa */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-[#828bb8] mb-1.5">
                    {currentLang === 'en' ? 'Cover Image' : 'Ảnh bìa đại diện'}
                  </label>
                  {albumForm.cover_image ? (
                    <div className="relative rounded overflow-hidden border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1a1b26] h-32 flex items-center justify-center group">
                      <img src={albumForm.cover_image} alt="" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <label className="px-3 py-1.5 rounded bg-white hover:bg-zinc-100 text-zinc-900 text-xs font-semibold cursor-pointer border border-zinc-300 transition-colors">
                          {currentLang === 'en' ? 'Change image' : 'Đổi ảnh'}
                          <input type="file" accept="image/*" onChange={handleUploadCover} className="hidden" />
                        </label>
                        <button
                          type="button"
                          onClick={() => setAlbumForm({ ...albumForm, cover_image: '' })}
                          className="px-3 py-1.5 rounded bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors"
                        >
                          {currentLang === 'en' ? 'Remove' : 'Xóa'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-2 h-20 border border-dashed border-zinc-300 dark:border-[#292e42] rounded cursor-pointer hover:border-blue-600 dark:hover:border-[#7aa2f7] bg-white dark:bg-[#1a1b26] transition-colors">
                      <Upload className="w-4 h-4 text-zinc-400 dark:text-[#828bb8]" />
                      <span className="text-xs text-zinc-600 dark:text-[#c0caf5] font-semibold">{currentLang === 'en' ? 'Upload cover image' : 'Tải ảnh bìa lên'}</span>
                      <input type="file" accept="image/*" onChange={handleUploadCover} className="hidden" />
                    </label>
                  )}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold transition-colors disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {selectedAlbumId
                        ? (currentLang === 'en' ? 'Save Album Info' : 'Lưu Thông Tin Album')
                        : (currentLang === 'en' ? 'Create Album (Step 1)' : 'Tạo Album Bước 1')}
                    </span>
                  </button>
                </div>
              </form>

              {/* 2. Quản lý Ảnh trong Album (chỉ hiển thị khi album đã tồn tại) */}
              {selectedAlbumId && (
                <div className="space-y-4 p-4 rounded bg-zinc-50 dark:bg-[#1e202f] border border-zinc-300 dark:border-[#292e42]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-[#7aa2f7]">
                      {currentLang === 'en'
                        ? `2. Album Photo Gallery (${(selectedAlbumDetail?.photos || []).length} photos)`
                        : `2. Thư viện ảnh trong Album (${(selectedAlbumDetail?.photos || []).length} ảnh)`}
                    </h4>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs text-zinc-700 dark:text-[#c0caf5] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={applyWatermark}
                          onChange={(e) => setApplyWatermark(e.target.checked)}
                          className="rounded-sm text-blue-600 dark:accent-[#7aa2f7]"
                        />
                        <span>{currentLang === 'en' ? 'Auto Watermark' : 'Đóng dấu Watermark tự động'}</span>
                      </label>
                      <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold cursor-pointer transition-colors">
                        <Plus className="w-3.5 h-3.5" />
                        <span>{currentLang === 'en' ? 'Add Photos to Album' : 'Thêm ảnh vào Album'}</span>
                        <input type="file" multiple accept="image/*" onChange={handleSelectPhotos} className="hidden" />
                      </label>
                    </div>
                  </div>

                  {/* Hàng đợi tải ảnh lên */}
                  {uploadQueue.length > 0 && (
                    <div className="p-3 bg-white dark:bg-[#1a1b26] border border-blue-300 dark:border-[#7aa2f7]/50 rounded space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-blue-600 dark:text-[#7aa2f7]">
                          {currentLang === 'en' ? `Ready to upload: ${uploadQueue.length} photo(s)` : `Sẵn sàng tải lên: ${uploadQueue.length} ảnh`}
                        </span>
                        <button
                          type="button"
                          onClick={handleStartUploadPhotos}
                          disabled={isUploadingPhotos}
                          className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold disabled:opacity-50"
                        >
                          {isUploadingPhotos
                            ? (currentLang === 'en' ? `Uploading ${uploadProgress.current}/${uploadProgress.total}...` : `Đang tải ${uploadProgress.current}/${uploadProgress.total}...`)
                            : (currentLang === 'en' ? 'Start Upload' : 'Bắt đầu tải lên')}
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                        {uploadQueue.map((item) => (
                          <div key={item.id} className="relative rounded overflow-hidden border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#24283b] p-1 space-y-1">
                            <img src={item.preview} alt="" className="w-full h-16 object-cover rounded-sm" />
                            <input
                              type="text"
                              placeholder={currentLang === 'en' ? 'Photo caption...' : 'Chú thích ảnh...'}
                              value={item.caption}
                              onChange={(e) => updateQueueCaption(item.id, e.target.value)}
                              className="w-full text-[10px] p-1 rounded-sm border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                            />
                            <button
                              type="button"
                              onClick={() => removeQueueItem(item.id)}
                              className="absolute top-2 right-2 p-1 bg-black/75 hover:bg-red-600 text-white rounded-sm"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Danh sách ảnh hiện có */}
                  {(selectedAlbumDetail?.photos || []).length === 0 ? (
                    <p className="text-xs text-zinc-500 dark:text-[#828bb8] italic py-4 text-center">{currentLang === 'en' ? 'No photos in this album yet.' : 'Album chưa có ảnh nào.'}</p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 max-h-72 overflow-y-auto p-1">
                      {selectedAlbumDetail.photos.map((photo) => {
                        const pUrl = photo.photo_url || photo.url;
                        return (
                          <div key={photo.id} className="group relative aspect-square rounded overflow-hidden border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1a1b26]">
                            <img src={pUrl} alt={photo.caption || ''} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-2">
                              <button
                                type="button"
                                onClick={() => handleDeletePhoto(photo.id)}
                                className="self-end p-1 rounded-sm bg-red-600 text-white hover:bg-red-700"
                                title={currentLang === 'en' ? 'Delete photo' : 'Xóa ảnh'}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                              <div className="flex items-center justify-between text-white text-[10px]">
                                <span className="truncate pr-1">{photo.caption || (currentLang === 'en' ? 'No caption' : 'Không chú thích')}</span>
                                <button type="button" onClick={() => setPreviewPhoto(photo)} className="p-1 hover:text-[#7aa2f7]">
                                  <ZoomIn className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end px-5 py-3 border-t border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f]">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] hover:bg-zinc-200 dark:hover:bg-[#24283b] text-zinc-800 dark:text-[#c0caf5] text-xs font-semibold transition-colors"
              >
                {currentLang === 'en' ? 'Close' : 'Đóng'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Xem trước ảnh lớn */}
      {previewPhoto && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 font-mono">
          <button
            onClick={() => setPreviewPhoto(null)}
            className="absolute top-5 right-5 text-zinc-300 hover:text-white p-2 rounded border border-[#292e42] bg-[#1e202f] hover:border-[#7aa2f7] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="max-w-3xl max-h-[85vh] flex flex-col items-center">
            <img
              src={previewPhoto.photo_url || previewPhoto.url}
              alt={previewPhoto.caption || ''}
              className="max-w-full max-h-[75vh] object-contain rounded border border-[#292e42]"
            />
            {previewPhoto.caption && (
              <p className="mt-3 text-center text-xs text-[#c0caf5]">
                {previewPhoto.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
