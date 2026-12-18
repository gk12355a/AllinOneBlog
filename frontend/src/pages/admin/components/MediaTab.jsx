import React, { useState, useMemo } from 'react';
import { Upload, Trash2, Search, X, Eye, Image as ImageIcon, Copy, Check, ExternalLink } from 'lucide-react';
import { mediaApi } from '../../../services/api';
import { useApp } from '../../../contexts/AppContext';
import PaginationControl from './PaginationControl';

export default function MediaTab({ mediaList = [], onMediaUpdated }) {
  const { t, lang } = useApp();
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [previewMedia, setPreviewMedia] = useState(null);
  const [copiedUrl, setCopiedUrl] = useState(null);

  // Phân trang & Tùy chọn số lượng dòng (pageSize)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const handleUploadMedia = async (e) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploading(true);
    const formData = new FormData();
    formData.append('file', uploadFile);

    try {
      const res = await mediaApi.upload(formData);
      if (res?.success || res?.data?.success) {
        setUploadFile(null);
        if (onMediaUpdated) onMediaUpdated();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteMedia = async (id, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(t('admin.delete_confirm_media') || (lang === 'en' ? 'Are you sure you want to delete this file?' : 'Bạn có chắc chắn muốn xóa tệp tin này không?'))) return;
    try {
      await mediaApi.deleteMedia(id);
      if (previewMedia?.id === id) setPreviewMedia(null);
      if (onMediaUpdated) onMediaUpdated();
    } catch (err) {
      alert('Error deleting media');
    }
  };

  const handleCopyUrl = (url, e) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  // Filtered Media List
  const filteredMedia = useMemo(() => {
    if (!searchTerm.trim()) return mediaList;
    const q = searchTerm.toLowerCase();
    return mediaList.filter((m) => m.filename?.toLowerCase().includes(q));
  }, [mediaList, searchTerm]);

  // Reset trang 1 khi lọc hoặc đổi pageSize
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, pageSize]);

  // Dữ liệu phân trang
  const paginatedMedia = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredMedia.slice(start, start + pageSize);
  }, [filteredMedia, currentPage, pageSize]);

  return (
    <div className="space-y-6 font-mono animate-fade-in">
      {/* Upload Box & Search Controls */}
      <div className="p-5 sm:p-6 bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
              <span>{t('admin.upload_title') || 'Quản Lý Hình Ảnh & Watermark'}</span>
              <span className="text-xs px-2 py-0.5 rounded-sm border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] text-zinc-700 dark:text-[#7aa2f7] font-bold">
                [{filteredMedia.length}]
              </span>
            </h3>
            <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-0.5">
              // Tải ảnh lên thư viện, đóng dấu bản quyền tự động và nhấp vào ảnh để xem chi tiết.
            </p>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={lang === 'en' ? 'Search by image filename...' : 'Tìm theo tên file ảnh...'}
              className="text-xs pl-8 pr-7 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] w-56 sm:w-64"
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
        </div>

        {/* Upload Form */}
        <form onSubmit={handleUploadMedia} className="flex flex-col sm:flex-row items-center gap-3 pt-3 border-t border-zinc-200 dark:border-[#292e42]">
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setUploadFile(e.target.files[0])}
            className="text-xs text-zinc-700 dark:text-[#828bb8] file:mr-3 file:py-2 file:px-4 file:rounded file:border file:border-zinc-300 dark:file:border-[#292e42] file:text-xs file:font-semibold file:bg-zinc-100 dark:file:bg-[#1e202f] file:text-zinc-800 dark:file:text-[#c0caf5] hover:file:border-blue-600 dark:hover:file:border-[#7aa2f7] cursor-pointer w-full sm:w-auto"
          />
          <button
            type="submit"
            disabled={!uploadFile || uploading}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold disabled:opacity-50 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            {uploading ? t('admin.uploading') || 'Đang tải...' : t('admin.upload_btn') || 'Tải ảnh lên'}
          </button>
        </form>
      </div>

      {/* Media Grid */}
      {filteredMedia.length === 0 ? (
        <div className="p-16 text-center border border-dashed border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#24283b] text-zinc-500 dark:text-[#828bb8]">
          <ImageIcon className="w-10 h-10 mx-auto stroke-1 mb-2" />
          <p className="text-xs font-medium">{lang === 'en' ? '[empty] No matching images found.' : '[empty] Không tìm thấy hình ảnh nào phù hợp.'}</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {paginatedMedia.map((m) => {
              const displayUrl = m.watermark_url || m.file_url || m.url;
              return (
                <div
                  key={m.id}
                  onClick={() => setPreviewMedia(m)}
                  className="group relative rounded overflow-hidden border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] hover:border-blue-600 dark:hover:border-[#7aa2f7] cursor-pointer transition-colors flex flex-col"
                >
                  <div className="relative w-full h-36 bg-zinc-100 dark:bg-[#1a1b26] overflow-hidden border-b border-zinc-200 dark:border-[#292e42]">
                    <img
                      src={displayUrl}
                      alt={m.filename}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => handleCopyUrl(displayUrl, e)}
                        title={lang === 'en' ? 'Copy image URL' : 'Copy URL ảnh'}
                        className="p-1.5 rounded bg-white text-zinc-900 hover:bg-zinc-100 border border-zinc-300 transition-colors"
                      >
                        {copiedUrl === displayUrl ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteMedia(m.id, e)}
                        className="p-1.5 rounded bg-red-600 text-white hover:bg-red-700 transition-colors"
                        title={lang === 'en' ? 'Delete image' : 'Xóa ảnh'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3">
                    <p className="text-xs font-semibold truncate text-zinc-900 dark:text-[#c0caf5]" title={m.filename}>
                      {m.filename}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-zinc-500 dark:text-[#828bb8] mt-1">
                      <span>{m.file_size ? `${(m.file_size / 1024).toFixed(1)} KB` : (lang === 'en' ? 'Image' : 'Ảnh')}</span>
                      <span className="text-blue-600 dark:text-[#7aa2f7] font-semibold">{lang === 'en' ? 'Click to view' : 'Bấm xem'}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Thanh Điều Hướng Phân Trang */}
          <div className="rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
            <PaginationControl
              currentPage={currentPage}
              pageSize={pageSize}
              totalItems={filteredMedia.length}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
              itemLabel={lang === 'en' ? 'images' : 'hình ảnh'}
              itemLabelEn="images"
            />
          </div>
        </div>
      )}

      {/* POPUP MODAL PREVIEW MEDIA */}
      {previewMedia && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 animate-fade-in">
          <div className="bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#7aa2f7]/60 rounded max-w-2xl w-full overflow-hidden animate-scale-up font-mono">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f]">
              <div className="min-w-0 flex-1 pr-4">
                <h3 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5] truncate">
                  {previewMedia.filename}
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-[#828bb8] mt-0.5">
                  {lang === 'en' ? 'Size:' : 'Kích thước:'} {previewMedia.file_size ? `${(previewMedia.file_size / 1024).toFixed(1)} KB` : 'N/A'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewMedia(null)}
                className="p-1.5 text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] rounded border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-white dark:hover:bg-[#1a1b26] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="max-h-[50vh] flex items-center justify-center bg-zinc-950 dark:bg-[#1a1b26] rounded overflow-hidden border border-zinc-300 dark:border-[#292e42] p-2">
                <img
                  src={previewMedia.watermark_url || previewMedia.file_url || previewMedia.url}
                  alt={previewMedia.filename}
                  className="max-h-[46vh] w-auto object-contain rounded-sm"
                />
              </div>

              {/* URL field with copy */}
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-[#828bb8] mb-1">{lang === 'en' ? 'File URL:' : 'Đường dẫn tệp (URL):'}</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={previewMedia.watermark_url || previewMedia.file_url || previewMedia.url}
                    className="w-full text-xs font-mono p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5]"
                  />
                  <button
                    type="button"
                    onClick={(e) => handleCopyUrl(previewMedia.watermark_url || previewMedia.file_url || previewMedia.url, e)}
                    className="px-3.5 py-2.5 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedUrl ? (lang === 'en' ? 'Copied' : 'Đã sao chép') : (lang === 'en' ? 'Copy' : 'Sao chép')}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-zinc-300 dark:border-[#292e42]">
                <button
                  type="button"
                  onClick={() => handleDeleteMedia(previewMedia.id)}
                  className="px-4 py-2 rounded border border-red-300 dark:border-[#f7768e]/40 hover:bg-red-50 dark:hover:bg-[#f7768e]/15 text-red-600 dark:text-[#f7768e] text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{lang === 'en' ? 'Delete this image' : 'Xóa ảnh này'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMedia(null)}
                  className="px-4 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] hover:bg-zinc-200 dark:hover:bg-[#292e42] text-zinc-800 dark:text-[#c0caf5] text-xs font-semibold transition-colors"
                >
                  {lang === 'en' ? 'Close' : 'Đóng'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
