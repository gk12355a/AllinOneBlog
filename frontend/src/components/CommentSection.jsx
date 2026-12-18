import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquare, Send, Trash2, Edit2, Loader2, Reply, CornerDownRight,
  Bold, Italic, Code, Quote, Link as LinkIcon, Image as ImageIcon, List
} from 'lucide-react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { postApi, mediaApi } from '../services/api';
import { useApp } from '../contexts/AppContext';

// Cấu hình marked an toàn
marked.setOptions({
  breaks: true,
  gfm: true,
});

export default function CommentSection({ slug }) {
  const { user, t } = useApp();
  const [comments, setComments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [content, setContent] = useState('');
  const [activeTab, setActiveTab] = useState('write'); // 'write', 'preview', 'split'
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  // States cho chỉnh sửa và trả lời (Reply)
  const [editingId, setEditingId] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [replyingTo, setReplyingTo] = useState(null); // { commentId, username }
  const [replyContent, setReplyContent] = useState('');
  const [isReplyingSubmitting, setIsReplyingSubmitting] = useState(false);

  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchComments();
  }, [slug]);

  const fetchComments = async () => {
    setIsLoading(true);
    try {
      const res = await postApi.getComments(slug);
      const data = res?.data || res;
      setComments(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Lỗi tải bình luận:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const renderMarkdown = (text) => {
    if (!text) return '';
    const rawHtml = marked.parse(text);
    return DOMPurify.sanitize(rawHtml);
  };

  // Upload ảnh trực tiếp lên Cloudinary
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert(t('comments.invalid_image_type'));
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      alert(t('comments.image_too_large'));
      return;
    }

    setIsUploadingImage(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await mediaApi.uploadUserImage(formData);
      const resData = res?.data || res;
      const imageUrl = resData?.url || resData?.watermark_url || resData?.file_url;

      if (imageUrl) {
        const textarea = textareaRef.current;
        const start = textarea ? textarea.selectionStart : content.length;
        const end = textarea ? textarea.selectionEnd : content.length;

        const before = content.substring(0, start);
        const after = content.substring(end);
        const lead = before.endsWith('\n') ? '' : (before.length === 0 ? '' : '\n\n');
        const imgMarkdown = `${lead}![${file.name}](${imageUrl})\n\n`;

        setContent(before + imgMarkdown + after);
      }
    } catch (err) {
      alert(err.response?.data?.message || err.message || t('comments.image_upload_failed'));
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const applyFormat = (formatType) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const val = textarea.value;
    const selected = val.substring(start, end);

    let before = val.substring(0, start);
    let after = val.substring(end);
    let insert = '';
    let cursorOffset = 0;

    switch (formatType) {
      case 'bold': {
        const text = selected || t('comments.md_bold_placeholder');
        const lead = (before.length > 0 && !before.endsWith(' ') && !before.endsWith('\n')) ? ' ' : '';
        const trail = (after.length > 0 && !after.startsWith(' ') && !after.startsWith('\n')) ? ' ' : '';
        insert = `${lead}**${text}**${trail}`;
        cursorOffset = lead.length + 2 + text.length;
        break;
      }
      case 'italic': {
        const text = selected || t('comments.md_italic_placeholder');
        const lead = (before.length > 0 && !before.endsWith(' ') && !before.endsWith('\n')) ? ' ' : '';
        const trail = (after.length > 0 && !after.startsWith(' ') && !after.startsWith('\n')) ? ' ' : '';
        insert = `${lead}*${text}*${trail}`;
        cursorOffset = lead.length + 1 + text.length;
        break;
      }
      case 'code': {
        if (selected.includes('\n')) {
          const lead = before.endsWith('\n') ? '' : '\n';
          const trail = after.startsWith('\n') ? '' : '\n';
          insert = `${lead}\`\`\`\n${selected || t('comments.md_code_placeholder')}\n\`\`\`${trail}`;
          cursorOffset = lead.length + 4 + (selected.length || 20);
        } else {
          const text = selected || 'code';
          insert = ` \`${text}\` `;
          cursorOffset = insert.length - 1;
        }
        break;
      }
      case 'quote': {
        const lead = before.endsWith('\n') ? '' : (before.length === 0 ? '' : '\n\n');
        const text = selected || t('comments.md_quote_placeholder');
        insert = `${lead}> ${text}\n\n`;
        cursorOffset = insert.length;
        break;
      }
      case 'link': {
        const url = prompt(t('comments.md_link_prompt'), 'https://');
        if (!url) return;
        const title = selected || t('comments.md_link_title');
        insert = ` [${title}](${url}) `;
        cursorOffset = insert.length;
        break;
      }
      case 'list': {
        const lead = before.endsWith('\n') ? '' : (before.length === 0 ? '' : '\n\n');
        const lines = selected ? selected.split('\n').map(l => `- ${l}`).join('\n') : t('comments.md_list_placeholder');
        insert = `${lead}${lines}\n\n`;
        cursorOffset = insert.length;
        break;
      }
      default:
        break;
    }

    const nextVal = before + insert + after;
    setContent(nextVal);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + cursorOffset, start + cursorOffset);
    }, 10);
  };

  // Đăng bình luận gốc
  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!content.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const res = await postApi.addComment(slug, content);
      const newComment = res?.data || res;
      setComments([newComment, ...comments]);
      setContent('');
      setActiveTab('write');
    } catch (err) {
      alert(err.response?.data?.message || err.message || t('comments.post_failed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Gửi trả lời bình luận (Reply like Facebook)
  const handleReplySubmit = async (parentId) => {
    if (!replyContent.trim() || isReplyingSubmitting) return;

    setIsReplyingSubmitting(true);
    try {
      const res = await postApi.addComment(slug, replyContent, parentId);
      const newReply = res?.data || res;

      // Cập nhật câu trả lời lồng vào bình luận cha
      setComments(comments.map(c => {
        if (c.id === parentId) {
          return {
            ...c,
            replies: [...(c.replies || []), newReply]
          };
        }
        return c;
      }));

      setReplyingTo(null);
      setReplyContent('');
    } catch (err) {
      alert(err.response?.data?.message || err.message || t('comments.reply_failed'));
    } finally {
      setIsReplyingSubmitting(false);
    }
  };

  const handleEditSubmit = async (commentId, isReply = false, parentId = null) => {
    if (!editContent.trim()) return;
    try {
      const res = await postApi.editComment(commentId, editContent);
      const updated = res?.data || res;

      if (isReply && parentId) {
        setComments(comments.map(c => {
          if (c.id === parentId) {
            return {
              ...c,
              replies: (c.replies || []).map(r => r.id === commentId ? { ...r, content: updated.content, updated_at: updated.updated_at } : r)
            };
          }
          return c;
        }));
      } else {
        setComments(comments.map(c => c.id === commentId ? { ...c, content: updated.content, updated_at: updated.updated_at } : c));
      }

      setEditingId(null);
      setEditContent('');
    } catch (err) {
      alert(t('comments.update_failed'));
    }
  };

  const handleDeleteComment = async (commentId, isReply = false, parentId = null) => {
    if (!window.confirm(t('comments.delete_confirm'))) return;
    try {
      await postApi.deleteComment(commentId);
      if (isReply && parentId) {
        setComments(comments.map(c => {
          if (c.id === parentId) {
            return {
              ...c,
              replies: (c.replies || []).filter(r => r.id !== commentId)
            };
          }
          return c;
        }));
      } else {
        setComments(comments.filter(c => c.id !== commentId));
      }
    } catch (err) {
      alert(t('comments.delete_failed'));
    }
  };

  // Tính tổng số bình luận bao gồm cả reply
  const totalCommentsCount = comments.reduce((acc, c) => acc + 1 + (c.replies?.length || 0), 0);

  return (
    <div className="pt-10 border-t border-zinc-300 dark:border-[#292e42] space-y-6 font-mono">
      {/* Title */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-lg font-bold text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-blue-600 dark:text-[#7aa2f7]" />
          <span>{t('comments.title')} ({totalCommentsCount})</span>
        </h3>
        <span className="px-2 py-0.5 rounded-sm bg-zinc-100 dark:bg-[#1e202f] border border-zinc-300 dark:border-[#292e42] text-[11px] text-zinc-600 dark:text-[#828bb8]">
          [thread:{totalCommentsCount}]
        </span>
      </div>

      {/* Editor */}
      {user ? (
        <form onSubmit={handlePostComment} className="border border-zinc-300 dark:border-[#292e42] rounded bg-white dark:bg-[#24283b] overflow-hidden space-y-0">
          {/* Editor Header: Tabs + Formatting Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between px-3 py-2 border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] gap-2">
            <div className="inline-flex items-center rounded-sm border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] divide-x divide-zinc-300 dark:divide-[#292e42] text-xs font-semibold self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActiveTab('write')}
                title={t('comments.mode_write')}
                className={`px-2.5 py-1 transition-colors ${activeTab === 'write' ? 'bg-blue-600 text-white dark:bg-[#7aa2f7] dark:text-[#1a1b26] font-bold' : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'}`}
              >
                [write]
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                title={t('comments.mode_preview')}
                className={`px-2.5 py-1 transition-colors ${activeTab === 'preview' ? 'bg-blue-600 text-white dark:bg-[#7aa2f7] dark:text-[#1a1b26] font-bold' : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'}`}
              >
                [preview]
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('split')}
                title={t('comments.mode_split')}
                className={`hidden md:inline-block px-2.5 py-1 transition-colors ${activeTab === 'split' ? 'bg-blue-600 text-white dark:bg-[#7aa2f7] dark:text-[#1a1b26] font-bold' : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'}`}
              >
                [split]
              </button>
            </div>

            {/* Toolbar */}
            <div className="flex items-center gap-1 text-zinc-600 dark:text-[#828bb8] overflow-x-auto">
              <button
                type="button"
                onClick={() => applyFormat('bold')}
                className="p-1.5 border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-white dark:hover:bg-[#1a1b26] rounded-sm text-xs hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
                title={t('comments.toolbar_bold')}
              >
                <Bold className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => applyFormat('italic')}
                className="p-1.5 border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-white dark:hover:bg-[#1a1b26] rounded-sm text-xs hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
                title={t('comments.toolbar_italic')}
              >
                <Italic className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => applyFormat('code')}
                className="p-1.5 border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-white dark:hover:bg-[#1a1b26] rounded-sm text-xs hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
                title={t('comments.toolbar_code')}
              >
                <Code className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => applyFormat('quote')}
                className="p-1.5 border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-white dark:hover:bg-[#1a1b26] rounded-sm text-xs hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
                title={t('comments.toolbar_quote')}
              >
                <Quote className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => applyFormat('link')}
                className="p-1.5 border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-white dark:hover:bg-[#1a1b26] rounded-sm text-xs hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
                title={t('comments.toolbar_link')}
              >
                <LinkIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={isUploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="px-2 py-1 border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] rounded-sm text-xs transition-colors flex items-center gap-1 font-semibold text-blue-600 dark:text-[#7aa2f7]"
                title={t('comments.toolbar_image')}
              >
                {isUploadingImage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                <span className="text-[11px] hidden sm:inline">{isUploadingImage ? t('comments.uploading_image') : t('comments.upload_image')}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => applyFormat('list')}
                className="p-1.5 border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-white dark:hover:bg-[#1a1b26] rounded-sm text-xs hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
                title={t('comments.toolbar_list')}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="p-3 bg-white dark:bg-[#1a1b26]">
            {activeTab === 'write' && (
              <textarea
                ref={textareaRef}
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={t('comments.placeholder').replace('{username}', user.username)}
                className="w-full bg-transparent text-xs sm:text-sm text-zinc-900 dark:text-[#c0caf5] placeholder-zinc-500 dark:placeholder-[#828bb8] outline-none resize-y min-h-[90px] leading-relaxed p-1 font-mono"
              />
            )}

            {activeTab === 'preview' && (
              <div className="p-3.5 min-h-[90px] rounded bg-zinc-50 dark:bg-[#1e202f] border border-zinc-300 dark:border-[#292e42] prose dark:prose-invert max-w-none text-xs sm:text-sm text-zinc-800 dark:text-[#c0caf5]">
                {content.trim() ? (
                  <div dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }} />
                ) : (
                  <p className="text-zinc-500 dark:text-[#828bb8] italic">{t('comments.preview_empty')}</p>
                )}
              </div>
            )}

            {activeTab === 'split' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <textarea
                  ref={textareaRef}
                  rows={3}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={t('comments.split_placeholder')}
                  className="w-full bg-zinc-50 dark:bg-[#1e202f] text-xs sm:text-sm text-zinc-900 dark:text-[#c0caf5] placeholder-zinc-500 dark:placeholder-[#828bb8] outline-none resize-y min-h-[90px] leading-relaxed p-2.5 border border-zinc-300 dark:border-[#292e42] focus:border-blue-600 dark:focus:border-[#7aa2f7] rounded font-mono"
                />
                <div className="p-3 min-h-[90px] rounded bg-zinc-50 dark:bg-[#1e202f] border border-zinc-300 dark:border-[#292e42] prose dark:prose-invert max-w-none text-xs text-zinc-800 dark:text-[#c0caf5] overflow-y-auto max-h-[160px]">
                  {content.trim() ? (
                    <div dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }} />
                  ) : (
                    <p className="text-zinc-500 dark:text-[#828bb8] italic">Live preview...</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-between px-3 py-2.5 bg-zinc-100 dark:bg-[#1e202f] border-t border-zinc-300 dark:border-[#292e42] gap-2 flex-wrap">
            <span className="text-[11px] text-zinc-600 dark:text-[#828bb8]">{t('comments.cloudinary_note')}</span>
            <button
              type="submit"
              disabled={!content.trim() || isSubmitting}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:hover:opacity-90 font-bold text-xs transition-colors disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? t('comments.submitting') : t('comments.submit')}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="p-6 rounded border border-dashed border-zinc-300 dark:border-[#292e42] text-center bg-zinc-50 dark:bg-[#24283b]">
          <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] mb-3">{t('comments.login_prompt')}</p>
          <Link
            to={`/login?redirect=/blog/${slug}`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 text-white dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:hover:opacity-90 text-xs font-bold transition-colors"
          >
            {t('comments.login_btn')}
          </Link>
        </div>
      )}

      {/* Comment List */}
      <div className="space-y-4 pt-2">
        {isLoading ? (
          <div className="py-8 text-center text-xs text-zinc-500 dark:text-[#828bb8] animate-pulse">{t('comments.loading')}</div>
        ) : comments.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500 dark:text-[#828bb8] border border-dashed border-zinc-300 dark:border-[#292e42] rounded bg-zinc-50 dark:bg-[#24283b]">
            {t('comments.empty')}
          </div>
        ) : (
          comments.map((comment) => {
            const isAuthor = user && (user.id === comment.user_id || user.username === comment.author?.username);
            const isAdmin = user && user.role === 'admin';
            const canModify = isAuthor || isAdmin;
            const isReplyingThis = replyingTo?.commentId === comment.id;

            return (
              <div key={comment.id} className="space-y-3">
                {/* Bình luận gốc */}
                <div className="rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] overflow-hidden transition-colors hover:border-blue-500/60 dark:hover:border-[#7aa2f7]/60">
                  {/* Header */}
                  <div className="flex items-center justify-between px-3.5 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-200 dark:border-[#292e42]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-sm bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] font-bold text-xs flex items-center justify-center uppercase shrink-0">
                        {comment.author?.username?.charAt(0) || 'U'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs text-zinc-900 dark:text-[#c0caf5]">
                            {comment.author?.username || t('comments.member')}
                          </span>
                          {comment.author?.role === 'admin' && (
                            <span className="px-1.5 py-0.2 rounded-sm text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-[#9ece6a]/15 dark:text-[#9ece6a] dark:border-[#9ece6a]/40">
                              ADMIN
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-zinc-500 dark:text-[#828bb8] block">
                          {new Date(comment.created_at).toLocaleString()}
                          {comment.updated_at && comment.updated_at !== comment.created_at && ` (${t('comments.edited')})`}
                        </span>
                      </div>
                    </div>

                    {/* Actions: Edit / Delete */}
                    {canModify && (
                      <div className="flex items-center gap-1 shrink-0">
                        {isAuthor && editingId !== comment.id && (
                          <button
                            onClick={() => {
                              setEditingId(comment.id);
                              setEditContent(comment.content);
                            }}
                            className="p-1.5 text-zinc-500 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] rounded-sm hover:bg-white dark:hover:bg-[#1a1b26] border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42] transition-colors"
                            title={t('comments.edit_title')}
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteComment(comment.id)}
                          className="p-1.5 text-zinc-500 dark:text-[#828bb8] hover:text-rose-600 dark:hover:text-[#f7768e] rounded-sm hover:bg-rose-50 dark:hover:bg-[#f7768e]/10 border border-transparent hover:border-rose-300 dark:hover:border-[#f7768e]/40 transition-colors"
                          title={t('comments.delete_title')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Body */}
                  <div className="p-3.5 space-y-2">
                    {editingId === comment.id ? (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] font-mono"
                        />
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => { setEditingId(null); setEditContent(''); }}
                            className="px-2.5 py-1 rounded-sm text-xs font-medium border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]"
                          >
                            {t('comments.cancel')}
                          </button>
                          <button
                            onClick={() => handleEditSubmit(comment.id)}
                            className="px-3 py-1 rounded-sm text-xs font-bold bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] hover:opacity-90"
                          >
                            {t('comments.save')}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="text-xs sm:text-sm text-zinc-800 dark:text-[#c0caf5] leading-relaxed prose dark:prose-invert max-w-none"
                        dangerouslySetInnerHTML={{ __html: renderMarkdown(comment.content) }}
                      />
                    )}

                    {/* Footer Action: Reply Button (Like Facebook) */}
                    <div className="pt-2 border-t border-dashed border-zinc-200 dark:border-[#292e42] flex items-center gap-4 text-xs font-semibold">
                      <button
                        onClick={() => {
                          if (!user) {
                            alert(t('comments.login_to_reply'));
                            return;
                          }
                          if (isReplyingThis) {
                            setReplyingTo(null);
                          } else {
                            setReplyingTo({ commentId: comment.id, username: comment.author?.username });
                            setReplyContent(`@${comment.author?.username} `);
                          }
                        }}
                        className="inline-flex items-center gap-1 text-zinc-600 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
                      >
                        <Reply className="w-3.5 h-3.5" />
                        <span>{isReplyingThis ? t('comments.cancel_reply') : t('comments.reply')}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Khung nhập Trả lời (Reply Input Box) */}
                {isReplyingThis && (
                  <div className="ml-5 sm:ml-9 p-3 rounded bg-zinc-50 dark:bg-[#1e202f] border border-blue-500/60 dark:border-[#7aa2f7]/60 space-y-2 animate-fade-in">
                    <div className="flex items-center justify-between text-xs text-blue-600 dark:text-[#7aa2f7]">
                      <span className="flex items-center gap-1 font-bold">
                        <CornerDownRight className="w-3.5 h-3.5" />
                        {t('comments.replying_to')} @{replyingTo.username}
                      </span>
                      <button
                        onClick={() => setReplyingTo(null)}
                        className="text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] text-[11px]"
                      >
                        {t('comments.close')}
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={replyContent}
                      onChange={(e) => setReplyContent(e.target.value)}
                      placeholder={t('comments.reply_placeholder')}
                      className="w-full text-xs p-2.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] placeholder-zinc-500 dark:placeholder-[#828bb8] outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] font-mono"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setReplyingTo(null)}
                        className="px-2.5 py-1 text-xs rounded-sm border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]"
                      >
                        {t('comments.cancel')}
                      </button>
                      <button
                        onClick={() => handleReplySubmit(comment.id)}
                        disabled={!replyContent.trim() || isReplyingSubmitting}
                        className="inline-flex items-center gap-1 px-3 py-1 text-xs font-bold rounded-sm bg-blue-600 hover:bg-blue-700 text-white dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:hover:opacity-90 disabled:opacity-50 transition-colors"
                      >
                        <Send className="w-3 h-3" />
                        <span>{isReplyingSubmitting ? t('comments.submitting') : t('comments.reply')}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Danh sách các câu trả lời lồng nhau (Nested Replies) */}
                {comment.replies && comment.replies.length > 0 && (
                  <div className="ml-5 sm:ml-9 space-y-2 border-l-2 border-zinc-300 dark:border-[#292e42] pl-3 sm:pl-4">
                    {comment.replies.map((reply) => {
                      const isReplyAuthor = user && (user.id === reply.user_id || user.username === reply.author?.username);
                      const canModifyReply = isReplyAuthor || (user && user.role === 'admin');

                      return (
                        <div
                          key={reply.id}
                          className="rounded bg-zinc-50 dark:bg-[#1e202f] border border-zinc-300 dark:border-[#292e42] overflow-hidden"
                        >
                          <div className="flex items-center justify-between px-3 py-1.5 bg-zinc-100 dark:bg-[#24283b] border-b border-zinc-200 dark:border-[#292e42]">
                            <div className="flex items-center gap-2 min-w-0 flex-wrap">
                              <div className="w-5 h-5 rounded-sm bg-purple-700 dark:bg-[#bb9af7] text-white dark:text-[#1a1b26] font-bold text-[10px] flex items-center justify-center uppercase shrink-0">
                                {reply.author?.username?.charAt(0) || 'U'}
                              </div>
                              <span className="font-bold text-xs text-zinc-900 dark:text-[#c0caf5]">
                                {reply.author?.username || t('comments.member')}
                              </span>
                              {reply.author?.role === 'admin' && (
                                <span className="px-1 py-0.1 rounded-sm text-[9px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-[#9ece6a]/15 dark:text-[#9ece6a] dark:border-[#9ece6a]/40">
                                  ADMIN
                                </span>
                              )}
                              <span className="text-[10px] text-zinc-500 dark:text-[#828bb8]">
                                {new Date(reply.created_at).toLocaleString()}
                              </span>
                            </div>

                            {canModifyReply && (
                              <div className="flex items-center gap-1 shrink-0">
                                {isReplyAuthor && editingId !== reply.id && (
                                  <button
                                    onClick={() => {
                                      setEditingId(reply.id);
                                      setEditContent(reply.content);
                                    }}
                                    className="p-1 text-zinc-500 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] rounded-sm"
                                    title={t('comments.edit_short')}
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </button>
                                )}
                                <button
                                  onClick={() => handleDeleteComment(reply.id, true, comment.id)}
                                  className="p-1 text-zinc-500 dark:text-[#828bb8] hover:text-rose-600 dark:hover:text-[#f7768e] rounded-sm"
                                  title={t('comments.delete_short')}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="p-3">
                            {editingId === reply.id ? (
                              <div className="space-y-1.5">
                                <textarea
                                  rows={2}
                                  value={editContent}
                                  onChange={(e) => setEditContent(e.target.value)}
                                  className="w-full text-xs p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] font-mono"
                                />
                                <div className="flex gap-1.5 justify-end">
                                  <button
                                    onClick={() => { setEditingId(null); setEditContent(''); }}
                                    className="px-2 py-0.5 text-xs rounded-sm border border-zinc-300 dark:border-[#292e42] text-zinc-600 dark:text-[#828bb8]"
                                  >
                                    {t('comments.cancel')}
                                  </button>
                                  <button
                                    onClick={() => handleEditSubmit(reply.id, true, comment.id)}
                                    className="px-2.5 py-0.5 text-xs font-bold bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] rounded-sm"
                                  >
                                    {t('comments.save')}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div
                                className="text-xs text-zinc-800 dark:text-[#c0caf5] leading-relaxed prose dark:prose-invert max-w-none"
                                dangerouslySetInnerHTML={{ __html: renderMarkdown(reply.content) }}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
