import React, { useState } from 'react';
import {
  Edit3,
  Trash2,
  FolderGit2,
  Plus,
  Star,
  ExternalLink,
  Upload,
  X,
  Search,
  Loader2
} from 'lucide-react';
import { GithubIcon } from '../../../components/SocialIcons';
import { contentApi, mediaApi } from '../../../services/api';
import { useApp } from '../../../contexts/AppContext';
import PaginationControl from './PaginationControl';

export default function ProjectsTab({ projects = [], onProjectsUpdated }) {
  const { t, lang, showToast } = useApp();

  const [projectForm, setProjectForm] = useState({
    title: '',
    title_en: '',
    description: '',
    description_en: '',
    content: '',
    content_en: '',
    tech_stack: '',
    demo_link: '',
    github_link: '',
    show_demo: true,
    show_github: true,
    image_url: '',
    is_featured: true,
    sort_order: 1
  });
  const [techInput, setTechInput] = useState('');
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');

  // Phân trang & Tùy chọn số lượng dòng (pageSize)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Common quick tech suggestions
  const suggestedTechs = ['React', 'TypeScript', 'TailwindCSS', 'Python', 'Flask', 'Docker', 'Kubernetes', 'PostgreSQL', 'Redis'];

  // Parse comma-separated tech stack string into array of chips
  const techChips = React.useMemo(() => {
    if (!projectForm.tech_stack) return [];
    if (Array.isArray(projectForm.tech_stack)) return projectForm.tech_stack;
    return projectForm.tech_stack
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }, [projectForm.tech_stack]);

  const addTechChip = (techName) => {
    const clean = techName.trim();
    if (!clean || techChips.includes(clean)) return;
    const nextList = [...techChips, clean];
    setProjectForm({ ...projectForm, tech_stack: nextList.join(', ') });
    setTechInput('');
  };

  const removeTechChip = (chipToRemove) => {
    const nextList = techChips.filter((c) => c !== chipToRemove);
    setProjectForm({ ...projectForm, tech_stack: nextList.join(', ') });
  };

  const handleTechKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTechChip(techInput);
    }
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
        setProjectForm((prev) => ({ ...prev, image_url: uploadedUrl }));
        showToast(lang === 'en' ? 'Preview image uploaded!' : 'Tải ảnh minh họa thành công!');
      }
    } catch (err) {
      alert(err.message || (lang === 'en' ? 'Image upload error' : 'Lỗi tải ảnh lên'));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        ...projectForm,
        sort_order: Number(projectForm.sort_order) || 0
      };
      if (editingProjectId) {
        await contentApi.updateProject(editingProjectId, payload);
        showToast(lang === 'en' ? 'Project updated!' : 'Cập nhật dự án thành công!');
      } else {
        await contentApi.createProject(payload);
        showToast(lang === 'en' ? 'Project created!' : 'Thêm dự án mới thành công!');
      }
      setIsModalOpen(false);
      setEditingProjectId(null);
      if (onProjectsUpdated) onProjectsUpdated();
    } catch (err) {
      alert(err.response?.data?.message || err.message || (lang === 'en' ? 'Error saving project' : 'Lỗi khi lưu dự án'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteProject = async (id, title, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(lang === 'en' ? `Are you sure you want to delete project "${title}"?` : `Bạn có chắc chắn muốn xóa dự án "${title}"?`)) return;
    try {
      await contentApi.deleteProject(id);
      showToast(lang === 'en' ? 'Project deleted!' : 'Đã xóa dự án thành công!');
      if (editingProjectId === id) {
        setIsModalOpen(false);
      }
      if (onProjectsUpdated) onProjectsUpdated();
    } catch (err) {
      alert(lang === 'en' ? 'Error deleting project' : 'Lỗi xóa dự án');
    }
  };

  const handleOpenCreateModal = () => {
    setEditingProjectId(null);
    setProjectForm({
      title: '',
      title_en: '',
      description: '',
      description_en: '',
      content: '',
      content_en: '',
      tech_stack: '',
      demo_link: '',
      github_link: '',
      show_demo: true,
      show_github: true,
      image_url: '',
      is_featured: true,
      sort_order: 1
    });
    setTechInput('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (proj) => {
    setEditingProjectId(proj.id);
    const techStackStr = Array.isArray(proj.tech_stack)
      ? proj.tech_stack.join(', ')
      : proj.tech_stack || '';

    setProjectForm({
      title: proj.title || '',
      title_en: proj.title_en || '',
      description: proj.description || '',
      description_en: proj.description_en || '',
      content: proj.content || '',
      content_en: proj.content_en || '',
      tech_stack: techStackStr,
      demo_link: proj.demo_link || '',
      github_link: proj.github_link || '',
      show_demo: proj.show_demo !== undefined ? !!proj.show_demo : true,
      show_github: proj.show_github !== undefined ? !!proj.show_github : true,
      image_url: proj.image_url || '',
      is_featured: !!proj.is_featured,
      sort_order: proj.sort_order || 1
    });
    setTechInput('');
    setIsModalOpen(true);
  };

  const filteredProjects = projects.filter((p) => {
    if (!searchFilter.trim()) return true;
    const q = searchFilter.toLowerCase();
    const titleMatch = p.title?.toLowerCase().includes(q);
    const techStr = Array.isArray(p.tech_stack) ? p.tech_stack.join(' ') : (p.tech_stack || '');
    const techMatch = techStr.toLowerCase().includes(q);
    return titleMatch || techMatch;
  });

  // Reset trang 1 khi lọc hoặc đổi pageSize
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchFilter, pageSize]);

  // Dữ liệu phân trang
  const paginatedProjects = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredProjects.slice(start, start + pageSize);
  }, [filteredProjects, currentPage, pageSize]);

  return (
    <div className="space-y-4 font-mono text-zinc-900 dark:text-[#c0caf5]">
      {/* Header & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2 uppercase tracking-wider">
            <span className="text-blue-600 dark:text-[#7aa2f7]">$</span>
            <FolderGit2 className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
            <span>{t('admin.projects_list_title')}</span>
            <span className="text-[11px] px-1.5 py-0.5 rounded-sm border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1a1b26] text-blue-700 dark:text-[#7aa2f7] font-bold">
              [{filteredProjects.length}]
            </span>
          </h2>
          <p className="text-[11px] text-zinc-500 dark:text-[#828bb8] mt-1">
            // Nhấp trực tiếp vào dự án để mở popup xem thông tin và chỉnh sửa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder={lang === 'en' ? 'Search projects, tech...' : 'Tìm kiếm dự án, tech...'}
              className="text-xs pl-8 pr-7 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/60 focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] w-48 sm:w-60"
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
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:hover:opacity-90 text-white text-xs font-bold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'Add Project' : 'Thêm Dự Án'}</span>
          </button>
        </div>
      </div>

      {/* Full-Width Project Items List */}
      <div className="border border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#24283b] overflow-hidden divide-y divide-zinc-200 dark:divide-[#292e42]">
        {filteredProjects.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 dark:text-[#828bb8] space-y-2">
            <FolderGit2 className="w-9 h-9 mx-auto text-zinc-400 dark:text-[#828bb8] stroke-1" />
            <p className="text-xs font-medium">{t('admin.no_projects')}</p>
          </div>
        ) : (
          paginatedProjects.map((proj) => {
            const parsedTechs = Array.isArray(proj.tech_stack)
              ? proj.tech_stack
              : (proj.tech_stack || '')
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);

            return (
              <div
                key={proj.id}
                onClick={() => handleOpenEditModal(proj)}
                className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-zinc-50 dark:hover:bg-[#1e202f] cursor-pointer transition-colors group"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  {/* Project Thumbnail Preview with Hover Zoom */}
                  {proj.image_url ? (
                    <div className="w-20 h-16 rounded overflow-hidden shrink-0 border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1a1b26] relative">
                      <img
                        src={proj.image_url}
                        alt={proj.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  ) : (
                    <div className="w-20 h-16 rounded bg-blue-50 dark:bg-[#1e202f] text-blue-600 dark:text-[#7aa2f7] flex items-center justify-center shrink-0 border border-zinc-300 dark:border-[#292e42]">
                      <FolderGit2 className="w-7 h-7 stroke-1" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5] truncate">
                        {proj.title}
                      </h3>
                      {proj.is_featured ? (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold bg-amber-50 dark:bg-[#e0af68]/10 text-amber-700 dark:text-[#e0af68] border border-amber-300 dark:border-[#e0af68]/40"
                          title={lang === 'en' ? 'Featured project on homepage' : 'Dự án nổi bật trên trang chủ'}
                        >
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500 dark:fill-[#e0af68] dark:text-[#e0af68]" />
                          <span>{t('admin.featured_badge')}</span>
                        </span>
                      ) : null}
                    </div>

                    <p className="text-xs text-zinc-600 dark:text-[#828bb8] line-clamp-1 leading-relaxed">
                      {proj.description || (lang === 'en' ? 'No description.' : 'Không có mô tả chi tiết.')}
                    </p>

                    {/* Tech Stack Chips */}
                    {parsedTechs.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {parsedTechs.map((tech, idx) => (
                          <span
                            key={idx}
                            className="px-1.5 py-0.5 rounded-sm bg-zinc-100 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#7aa2f7] font-mono text-[10px] font-semibold border border-zinc-300 dark:border-[#292e42]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0" onClick={(e) => e.stopPropagation()}>
                  {proj.demo_link && (
                    <a
                      href={proj.demo_link}
                      target="_blank"
                      rel="noreferrer"
                      className={`p-1.5 rounded border transition-colors ${
                        proj.show_demo
                          ? 'border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-blue-600 dark:text-[#7aa2f7]'
                          : 'border-dashed border-zinc-300 dark:border-[#292e42] text-zinc-400 dark:text-[#828bb8] opacity-60'
                      }`}
                      title={proj.show_demo ? (lang === 'en' ? 'Demo (Public)' : 'Demo (Đang hiển thị công khai)') : (lang === 'en' ? 'Demo (Hidden)' : 'Demo (Đang ẩn với người xem)')}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                  {proj.github_link && (
                    <a
                      href={proj.github_link}
                      target="_blank"
                      rel="noreferrer"
                      className={`p-1.5 rounded border transition-colors ${
                        proj.show_github
                          ? 'border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-zinc-900 dark:text-[#c0caf5]'
                          : 'border-dashed border-zinc-300 dark:border-[#292e42] text-zinc-400 dark:text-[#828bb8] opacity-60'
                      }`}
                      title={proj.show_github ? (lang === 'en' ? 'Source Code (Public)' : 'Source Code (Đang hiển thị công khai)') : (lang === 'en' ? 'Source Code (Hidden)' : 'Source Code (Đang ẩn với người xem)')}
                    >
                      <GithubIcon className="w-4 h-4" />
                    </a>
                  )}
                  <button
                    onClick={() => handleOpenEditModal(proj)}
                    className="px-2.5 py-1.5 rounded text-xs font-bold text-blue-700 dark:text-[#7aa2f7] bg-blue-50 dark:bg-[#7aa2f7]/10 hover:bg-blue-100 dark:hover:bg-[#7aa2f7]/20 border border-blue-300 dark:border-[#7aa2f7]/40 transition-colors flex items-center gap-1"
                    title={lang === 'en' ? 'Edit project' : 'Chỉnh sửa thông tin dự án'}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{lang === 'en' ? 'Edit' : 'Sửa'}</span>
                  </button>
                  <button
                    onClick={(e) => handleDeleteProject(proj.id, proj.title, e)}
                    className="p-1.5 text-zinc-500 dark:text-[#828bb8] hover:text-rose-600 dark:hover:text-[#f7768e] rounded hover:bg-rose-50 dark:hover:bg-[#f7768e]/10 transition-colors border border-transparent hover:border-rose-300 dark:hover:border-[#f7768e]/40"
                    title={lang === 'en' ? 'Delete project' : 'Xóa dự án'}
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
          totalItems={filteredProjects.length}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel={lang === 'en' ? 'projects' : 'dự án'}
          itemLabelEn="projects"
        />
      </div>

      {/* POPUP MODAL FOR CREATE / EDIT PROJECT */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75">
          <div className="bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#7aa2f7]/60 rounded w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden font-mono">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded bg-blue-50 dark:bg-[#1a1b26] border border-blue-300 dark:border-[#292e42] flex items-center justify-center text-blue-600 dark:text-[#7aa2f7]">
                  <FolderGit2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5] uppercase tracking-wider">
                    $ {editingProjectId ? t('admin.edit_project') : t('admin.create_project')}
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-[#828bb8]">
                    {editingProjectId ? (lang === 'en' ? `Editing: ${projectForm.title || editingProjectId}` : `Đang chỉnh sửa: ${projectForm.title || editingProjectId}`) : (lang === 'en' ? 'Enter project details and technologies' : 'Nhập thông tin dự án và công nghệ sử dụng')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] rounded border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-white dark:hover:bg-[#1a1b26] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveProject} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1">
                  {t('admin.project_name')} <span className="text-rose-600 dark:text-[#f7768e]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={projectForm.title}
                  onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
                  placeholder={lang === 'en' ? 'e.g. Microservices Blog Cloud Platform' : 'VD: Nền tảng Microservices Blog Cloud'}
                  className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-semibold focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1">
                  Title (EN)
                </label>
                <input
                  type="text"
                  value={projectForm.title_en}
                  onChange={(e) => setProjectForm({ ...projectForm, title_en: e.target.value })}
                  placeholder="e.g. Microservices Blog Cloud Platform"
                  className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-semibold focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1">
                  {t('admin.project_desc')} <span className="text-rose-600 dark:text-[#f7768e]">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={projectForm.description}
                  onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
                  placeholder={lang === 'en' ? 'Describe project goals, architecture, and results...' : 'Mô tả mục tiêu, kiến trúc và kết quả đạt được của dự án...'}
                  className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1">
                  Description (EN)
                </label>
                <textarea
                  rows={3}
                  value={projectForm.description_en}
                  onChange={(e) => setProjectForm({ ...projectForm, description_en: e.target.value })}
                  placeholder="Describe the project goals, architecture, and outcomes in English..."
                  className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1">
                  Content (VI)
                </label>
                <textarea
                  rows={3}
                  value={projectForm.content}
                  onChange={(e) => setProjectForm({ ...projectForm, content: e.target.value })}
                  placeholder={lang === 'en' ? 'Detailed project content (optional)...' : 'Nội dung chi tiết dự án (tùy chọn)...'}
                  className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1">
                  Content (EN)
                </label>
                <textarea
                  rows={3}
                  value={projectForm.content_en}
                  onChange={(e) => setProjectForm({ ...projectForm, content_en: e.target.value })}
                  placeholder="Detailed project content in English (optional)..."
                  className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] leading-relaxed"
                />
              </div>

              {/* Tag Input for Tech Stack */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1">
                  {t('admin.project_tech')} ({lang === 'en' ? 'Type and press Enter' : 'Gõ tên rồi nhấn Enter'})
                </label>

                {/* Chips Box */}
                <div className="p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {techChips.map((tech) => (
                      <span
                        key={tech}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] font-mono text-xs font-semibold border border-blue-300 dark:border-[#7aa2f7]/40"
                      >
                        <span>{tech}</span>
                        <button
                          type="button"
                          onClick={() => removeTechChip(tech)}
                          className="hover:text-rose-600 dark:hover:text-[#f7768e]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    <input
                      type="text"
                      value={techInput}
                      onChange={(e) => setTechInput(e.target.value)}
                      onKeyDown={handleTechKeyDown}
                      placeholder={lang === 'en' ? 'Type tech and press Enter (React, Docker...)' : 'Gõ tech rồi Enter (React, Docker...)'}
                      className="text-xs bg-transparent outline-none flex-1 min-w-[140px] p-0.5 text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/60"
                    />
                  </div>

                  {/* Quick suggestions */}
                  <div className="flex flex-wrap gap-1 pt-2 border-t border-zinc-200 dark:border-[#292e42]">
                    <span className="text-[10px] text-zinc-500 dark:text-[#828bb8] mr-1 self-center">{lang === 'en' ? 'Quick suggestions:' : 'Gợi ý nhanh:'}</span>
                    {suggestedTechs.map((tech) => (
                      <button
                        key={tech}
                        type="button"
                        onClick={() => addTechChip(tech)}
                        className="px-1.5 py-0.5 rounded-sm border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1e202f] text-zinc-700 dark:text-[#828bb8] text-[10px] font-mono hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
                      >
                        +{tech}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Project Image Direct Upload or URL */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1.5">
                  {lang === 'en' ? 'Project Preview Image' : 'Ảnh minh họa dự án'}
                </label>

                {projectForm.image_url ? (
                  <div className="relative rounded overflow-hidden border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] group">
                    <img
                      src={projectForm.image_url}
                      alt="Project Preview"
                      className="w-full h-36 object-cover"
                    />
                    <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-zinc-300 bg-white text-zinc-900 text-xs font-bold cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{lang === 'en' ? 'Change image' : 'Đổi ảnh'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadImage}
                          className="hidden"
                          disabled={isUploading}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setProjectForm({ ...projectForm, image_url: '' })}
                        className="px-3 py-1.5 rounded bg-rose-600 dark:bg-[#f7768e] text-white dark:text-[#1a1b26] text-xs font-bold hover:opacity-90 transition-colors"
                      >
                        {lang === 'en' ? 'Remove image' : 'Xóa ảnh'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="border border-dashed border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] bg-zinc-50 dark:bg-[#1a1b26] rounded p-4 flex flex-col items-center justify-center cursor-pointer transition-colors text-center group">
                    {isUploading ? (
                      <Loader2 className="w-6 h-6 text-blue-600 dark:text-[#7aa2f7] animate-spin mb-1" />
                    ) : (
                      <Upload className="w-6 h-6 text-zinc-400 dark:text-[#828bb8] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] mb-1" />
                    )}
                    <span className="text-xs font-semibold text-zinc-700 dark:text-[#c0caf5]">
                      {isUploading ? (lang === 'en' ? 'Uploading...' : 'Đang tải ảnh...') : (lang === 'en' ? 'Upload preview image from device' : 'Tải ảnh minh họa lên từ máy tính')}
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-[#828bb8]">{lang === 'en' ? 'PNG, JPG, WEBP (Auto-optimized)' : 'PNG, JPG, WEBP (Tự động tối ưu)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadImage}
                      className="hidden"
                      disabled={isUploading}
                    />
                  </label>
                )}
              </div>

              {/* Links Section */}
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8]">
                      {t('admin.demo_link')}
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-zinc-600 dark:text-[#828bb8]">
                        <input
                          type="checkbox"
                          checked={projectForm.show_demo}
                          onChange={(e) => setProjectForm({ ...projectForm, show_demo: e.target.checked })}
                          className="rounded-sm border-zinc-300 dark:border-[#292e42] accent-blue-600 dark:accent-[#7aa2f7] focus:ring-0 w-3.5 h-3.5"
                        />
                        <span>{projectForm.show_demo ? (lang === 'en' ? 'Public' : 'Hiện công khai') : (lang === 'en' ? 'Hidden' : 'Ẩn')}</span>
                      </label>
                      {projectForm.demo_link && (
                        <a
                          href={projectForm.demo_link}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] text-blue-600 dark:text-[#7aa2f7] hover:underline inline-flex items-center gap-0.5"
                        >
                          <span>{lang === 'en' ? 'Open' : 'Mở thử'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  <input
                    type="url"
                    value={projectForm.demo_link}
                    onChange={(e) => setProjectForm({ ...projectForm, demo_link: e.target.value })}
                    placeholder="https://my-demo-app.com"
                    className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-mono focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8]">
                      {t('admin.source_link')}
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-zinc-600 dark:text-[#828bb8]">
                        <input
                          type="checkbox"
                          checked={projectForm.show_github}
                          onChange={(e) => setProjectForm({ ...projectForm, show_github: e.target.checked })}
                          className="rounded-sm border-zinc-300 dark:border-[#292e42] accent-blue-600 dark:accent-[#7aa2f7] focus:ring-0 w-3.5 h-3.5"
                        />
                        <span>{projectForm.show_github ? (lang === 'en' ? 'Public' : 'Hiện công khai') : (lang === 'en' ? 'Hidden' : 'Ẩn')}</span>
                      </label>
                      {projectForm.github_link && (
                        <a
                          href={projectForm.github_link}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] text-blue-600 dark:text-[#7aa2f7] hover:underline inline-flex items-center gap-0.5"
                        >
                          <span>{lang === 'en' ? 'Open Github' : 'Mở Github'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  <input
                    type="url"
                    value={projectForm.github_link}
                    onChange={(e) => setProjectForm({ ...projectForm, github_link: e.target.value })}
                    placeholder="https://github.com/my-username/repo"
                    className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-mono focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                  />
                </div>
              </div>

              {/* Toggle Switch: Featured on Home */}
              <div className="flex items-center justify-between p-3.5 rounded bg-zinc-50 dark:bg-[#1e202f] border border-zinc-300 dark:border-[#292e42]">
                <div>
                  <span className="text-xs font-bold text-zinc-900 dark:text-[#c0caf5] block">
                    {lang === 'en' ? 'Show on Homepage' : 'Hiển thị ở Trang Chủ'}
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-[#828bb8] block mt-0.5">
                    {lang === 'en' ? 'Appears in "Featured Projects" for readers' : 'Xuất hiện trong mục &quot;Dự Án Nổi Bật&quot; cho độc giả xem'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setProjectForm({ ...projectForm, is_featured: !projectForm.is_featured })}
                  className={`relative inline-flex h-5 w-9 items-center rounded-sm border transition-colors focus:outline-none ${
                    projectForm.is_featured
                      ? 'bg-blue-600 border-blue-600 dark:bg-[#7aa2f7] dark:border-[#7aa2f7]'
                      : 'bg-zinc-200 border-zinc-300 dark:bg-[#1a1b26] dark:border-[#292e42]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-sm transition-transform ${
                      projectForm.is_featured
                        ? 'translate-x-4 bg-white dark:bg-[#1a1b26]'
                        : 'translate-x-0.5 bg-zinc-500 dark:bg-[#828bb8]'
                    }`}
                  />
                </button>
              </div>

              {/* Modal Action Buttons */}
              <div className="pt-3 border-t border-zinc-200 dark:border-[#292e42] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1e202f] transition-colors"
                >
                  {lang === 'en' ? 'Cancel' : 'Hủy bỏ'}
                </button>
                <button
                  type="submit"
                  disabled={isSaving || isUploading}
                  className="px-5 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:hover:opacity-90 text-white text-xs font-bold transition-colors disabled:opacity-50"
                >
                  {isSaving ? (lang === 'en' ? 'Saving...' : 'Đang lưu...') : editingProjectId ? t('admin.btn_update_project') : t('admin.btn_create_project')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
