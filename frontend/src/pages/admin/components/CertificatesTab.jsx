import React, { useState } from 'react';
import {
  Award,
  Plus,
  Edit3,
  Trash2,
  ExternalLink,
  Upload,
  X,
  Search,
  Loader2,
  Calendar,
  Hash,
  FileText
} from 'lucide-react';
import { contentApi, mediaApi } from '../../../services/api';
import { useApp } from '../../../contexts/AppContext';
import PaginationControl from './PaginationControl';

export default function CertificatesTab({ certificates = [], onCertificatesUpdated }) {
  const { lang, showToast } = useApp();

  const emptyForm = {
    title: '',
    issuer: '',
    issue_date: '',
    credential_id: '',
    credential_url: '',
    image_url: '',
    pdf_url: '',
    description: '',
    skills: '',
    sort_order: 1
  };

  const [certForm, setCertForm] = useState(emptyForm);
  const [editingCertId, setEditingCertId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const openCreateModal = () => {
    setEditingCertId(null);
    setCertForm({ ...emptyForm, sort_order: certificates.length + 1 });
    setIsModalOpen(true);
  };

  const openEditModal = (cert) => {
    setEditingCertId(cert.id);
    setCertForm({
      title: cert.title || '',
      issuer: cert.issuer || '',
      issue_date: cert.issue_date || '',
      credential_id: cert.credential_id || '',
      credential_url: cert.credential_url || '',
      image_url: cert.image_url || '',
      pdf_url: cert.pdf_url || '',
      description: cert.description || '',
      skills: Array.isArray(cert.skills) ? cert.skills.join(', ') : (cert.skills || ''),
      sort_order: cert.sort_order ?? 0
    });
    setIsModalOpen(true);
  };

  const handleUploadImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('apply_watermark', 'false');

    setIsUploading(true);
    try {
      const res = await mediaApi.upload(formData);
      const data = res?.data || res;
      const uploadedUrl = data?.file?.watermarked_url || data?.file?.url || data?.url;
      if (uploadedUrl) {
        setCertForm((prev) => ({ ...prev, image_url: uploadedUrl }));
        showToast(lang === 'vi' ? 'Tải ảnh chứng chỉ thành công!' : 'Certificate image uploaded!');
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message || (lang === 'en' ? 'Upload failed' : 'Lỗi tải ảnh lên'), 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!certForm.title.trim() || !certForm.issuer.trim()) {
      showToast(lang === 'vi' ? 'Vui lòng nhập tên chứng chỉ và tổ chức cấp!' : 'Title and issuer are required!', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        ...certForm,
        sort_order: Number(certForm.sort_order) || 0
      };

      if (editingCertId) {
        await contentApi.updateCertificate(editingCertId, payload);
        showToast(lang === 'vi' ? 'Cập nhật chứng chỉ thành công!' : 'Certificate updated!');
      } else {
        await contentApi.createCertificate(payload);
        showToast(lang === 'vi' ? 'Thêm chứng chỉ mới thành công!' : 'Certificate created!');
      }

      setIsModalOpen(false);
      onCertificatesUpdated?.();
    } catch (err) {
      showToast(err.response?.data?.message || err.message || (lang === 'en' ? 'Failed to save certificate' : 'Lưu chứng chỉ thất bại'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (cert) => {
    const confirmMsg = lang === 'vi'
      ? `Bạn có chắc chắn muốn xóa chứng chỉ "${cert.title}"?`
      : `Are you sure you want to delete "${cert.title}"?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      await contentApi.deleteCertificate(cert.id);
      showToast(lang === 'vi' ? 'Đã xóa chứng chỉ!' : 'Certificate deleted!');
      onCertificatesUpdated?.();
    } catch (err) {
      showToast(err.response?.data?.message || err.message || (lang === 'en' ? 'Delete failed' : 'Xóa thất bại'), 'error');
    }
  };

  const filteredCertificates = certificates.filter((c) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    const skillsStr = Array.isArray(c.skills) ? c.skills.join(', ') : (c.skills || '');
    return (
      (c.title || '').toLowerCase().includes(q) ||
      (c.issuer || '').toLowerCase().includes(q) ||
      (c.credential_id || '').toLowerCase().includes(q) ||
      skillsStr.toLowerCase().includes(q)
    );
  });

  const totalItems = filteredCertificates.length;
  const paginatedCertificates = filteredCertificates.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const inputClass =
    'w-full px-3 py-2 text-xs rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/60 font-mono focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] transition-colors';

  const labelClass =
    'block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1 font-mono';

  return (
    <div className="space-y-5 font-mono text-zinc-900 dark:text-[#c0caf5]">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#24283b] p-4 rounded border border-zinc-300 dark:border-[#292e42]">
        <div className="relative flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => {
              setSearchFilter(e.target.value);
              setCurrentPage(1);
            }}
            placeholder={lang === 'vi' ? 'Tìm chứng chỉ, tổ chức cấp, mã...' : 'Search certificates, issuer, ID...'}
            className="w-full pl-9 pr-4 py-2 text-xs rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/60 focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          />
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:hover:opacity-90 text-white text-xs font-bold transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Thêm chứng chỉ' : 'Add Certificate'}</span>
        </button>
      </div>

      {/* Certificates List */}
      {filteredCertificates.length === 0 ? (
        <div className="text-center py-14 bg-white dark:bg-[#24283b] rounded border border-dashed border-zinc-300 dark:border-[#292e42]">
          <Award className="w-10 h-10 text-zinc-400 dark:text-[#828bb8] mx-auto mb-3 stroke-1" />
          <p className="text-zinc-500 dark:text-[#828bb8] text-xs">
            {searchFilter
              ? (lang === 'vi' ? 'Không tìm thấy chứng chỉ nào khớp.' : 'No matching certificates found.')
              : (lang === 'vi' ? 'Chưa có chứng chỉ nào. Hãy thêm chứng chỉ đầu tiên!' : 'No certificates yet.')}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-zinc-300 dark:border-[#292e42] text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] bg-zinc-100 dark:bg-[#1e202f]">
                  <th className="py-3 px-4">{lang === 'vi' ? 'Chứng chỉ' : 'Certificate'}</th>
                  <th className="py-3 px-4">{lang === 'vi' ? 'Tổ chức cấp' : 'Issuer'}</th>
                  <th className="py-3 px-4">{lang === 'vi' ? 'Ngày cấp / Mã' : 'Date / ID'}</th>
                  <th className="py-3 px-4 text-center">{lang === 'vi' ? 'Thứ tự' : 'Order'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'vi' ? 'Hành động' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-[#292e42]">
                {paginatedCertificates.map((cert) => (
                  <tr
                    key={cert.id}
                    onClick={() => openEditModal(cert)}
                    className="hover:bg-zinc-50 dark:hover:bg-[#1e202f] transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded overflow-hidden bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] shrink-0 flex items-center justify-center">
                          {cert.image_url ? (
                            <img src={cert.image_url} alt={cert.title} className="w-full h-full object-cover" />
                          ) : (
                            <Award className="w-5 h-5 text-blue-600 dark:text-[#7aa2f7]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-zinc-900 dark:text-[#c0caf5] truncate max-w-xs">
                            {cert.title}
                          </div>
                          {cert.skills && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {(Array.isArray(cert.skills) ? cert.skills : cert.skills.split(','))
                                .map((s) => s.trim())
                                .filter(Boolean)
                                .slice(0, 3)
                                .map((skill, idx) => (
                                  <span
                                    key={idx}
                                    className="px-1.5 py-0.5 text-[10px] font-semibold rounded-sm bg-blue-50 dark:bg-[#7aa2f7]/10 text-blue-700 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40"
                                  >
                                    {skill}
                                  </span>
                                ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-700 dark:text-[#c0caf5] font-medium">
                      {cert.issuer}
                    </td>
                    <td className="py-3.5 px-4 text-[11px] text-zinc-500 dark:text-[#828bb8] space-y-1">
                      {cert.issue_date && (
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-[#e0af68]" />
                          <span>{cert.issue_date}</span>
                        </div>
                      )}
                      {cert.credential_id && (
                        <div className="flex items-center gap-1 font-mono text-zinc-700 dark:text-[#c0caf5]">
                          <Hash className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                          <span className="truncate max-w-[140px]">{cert.credential_id}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono text-xs text-zinc-600 dark:text-[#828bb8]">
                      #{cert.sort_order ?? 0}
                    </td>
                    <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        {cert.credential_url && (
                          <a
                            href={cert.credential_url}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded border border-transparent hover:border-blue-300 dark:hover:border-[#7aa2f7]/40 text-zinc-500 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] hover:bg-blue-50 dark:hover:bg-[#7aa2f7]/10 transition-colors"
                            title={lang === 'vi' ? 'Xem link xác thực' : 'Verify Credential'}
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          onClick={() => openEditModal(cert)}
                          className="p-1.5 rounded border border-transparent hover:border-blue-300 dark:hover:border-[#7aa2f7]/40 text-zinc-500 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] hover:bg-blue-50 dark:hover:bg-[#7aa2f7]/10 transition-colors"
                          title={lang === 'vi' ? 'Chỉnh sửa' : 'Edit'}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(cert)}
                          className="p-1.5 rounded border border-transparent hover:border-rose-300 dark:hover:border-[#f7768e]/40 text-zinc-500 dark:text-[#828bb8] hover:text-rose-600 dark:hover:text-[#f7768e] hover:bg-rose-50 dark:hover:bg-[#f7768e]/10 transition-colors"
                          title={lang === 'vi' ? 'Xóa' : 'Delete'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-zinc-200 dark:border-[#292e42]">
            <PaginationControl
              currentPage={currentPage}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(newSize) => {
                setPageSize(newSize);
                setCurrentPage(1);
              }}
            />
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#7aa2f7]/60 w-full max-w-2xl max-h-[90vh] overflow-y-auto font-mono">
            <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f]">
              <h3 className="text-sm font-bold flex items-center gap-2 uppercase tracking-wider text-zinc-900 dark:text-[#c0caf5]">
                <span className="text-blue-600 dark:text-[#7aa2f7]">$</span>
                <Award className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
                <span>
                  {editingCertId
                    ? (lang === 'vi' ? 'Cập nhật chứng chỉ' : 'Edit Certificate')
                    : (lang === 'vi' ? 'Thêm chứng chỉ mới' : 'Add New Certificate')}
                </span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-white dark:hover:bg-[#1a1b26] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>
                    {lang === 'vi' ? 'Tên chứng chỉ *' : 'Title *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={certForm.title}
                    onChange={(e) => setCertForm({ ...certForm, title: e.target.value })}
                    placeholder="e.g. Certified Kubernetes Administrator (CKA)"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    {lang === 'vi' ? 'Tổ chức cấp *' : 'Issuer *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={certForm.issuer}
                    onChange={(e) => setCertForm({ ...certForm, issuer: e.target.value })}
                    placeholder="e.g. Cloud Native Computing Foundation"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>
                    {lang === 'vi' ? 'Ngày cấp' : 'Issue Date'}
                  </label>
                  <input
                    type="text"
                    value={certForm.issue_date}
                    onChange={(e) => setCertForm({ ...certForm, issue_date: e.target.value })}
                    placeholder="e.g. 10/2026"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    {lang === 'vi' ? 'Mã chứng chỉ (ID)' : 'Credential ID'}
                  </label>
                  <input
                    type="text"
                    value={certForm.credential_id}
                    onChange={(e) => setCertForm({ ...certForm, credential_id: e.target.value })}
                    placeholder="LF-123456"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    {lang === 'vi' ? 'Thứ tự hiển thị' : 'Sort Order'}
                  </label>
                  <input
                    type="number"
                    value={certForm.sort_order}
                    onChange={(e) => setCertForm({ ...certForm, sort_order: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  {lang === 'vi' ? 'Link xác thực (Credential URL)' : 'Credential URL'}
                </label>
                <input
                  type="url"
                  value={certForm.credential_url}
                  onChange={(e) => setCertForm({ ...certForm, credential_url: e.target.value })}
                  placeholder="https://www.credly.com/badges/..."
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>
                  {lang === 'vi' ? 'Ảnh chứng chỉ (URL hoặc tải lên)' : 'Certificate Image'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={certForm.image_url}
                    onChange={(e) => setCertForm({ ...certForm, image_url: e.target.value })}
                    placeholder="https://..."
                    className={`flex-1 ${inputClass}`}
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-zinc-800 dark:text-[#c0caf5] text-xs font-bold cursor-pointer transition-colors shrink-0">
                    {isUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                    <span>{lang === 'vi' ? 'Tải ảnh' : 'Upload'}</span>
                    <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" disabled={isUploading} />
                  </label>
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  {lang === 'vi' ? 'Link PDF (Tùy chọn)' : 'PDF URL (Optional)'}
                </label>
                <div className="relative">
                  <FileText className="w-3.5 h-3.5 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="url"
                    value={certForm.pdf_url}
                    onChange={(e) => setCertForm({ ...certForm, pdf_url: e.target.value })}
                    placeholder="https://..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/60 font-mono focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  {lang === 'vi' ? 'Kỹ năng liên quan (cách nhau bằng dấu phẩy)' : 'Skills (comma separated)'}
                </label>
                <input
                  type="text"
                  value={certForm.skills}
                  onChange={(e) => setCertForm({ ...certForm, skills: e.target.value })}
                  placeholder="Kubernetes, Docker, Linux, Security"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>
                  {lang === 'vi' ? 'Mô tả ngắn' : 'Description'}
                </label>
                <textarea
                  rows={3}
                  value={certForm.description}
                  onChange={(e) => setCertForm({ ...certForm, description: e.target.value })}
                  placeholder={lang === 'vi' ? 'Mô tả chi tiết về chứng chỉ...' : 'Certificate details...'}
                  className={inputClass}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-[#292e42]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1e202f] transition-colors"
                >
                  {lang === 'vi' ? 'Hủy' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:hover:opacity-90 text-white text-xs font-bold transition-colors disabled:opacity-50"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingCertId ? (lang === 'vi' ? 'Lưu thay đổi' : 'Save Changes') : (lang === 'vi' ? 'Tạo chứng chỉ' : 'Create')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
