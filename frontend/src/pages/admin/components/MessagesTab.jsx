import React, { useState, useEffect, useRef } from 'react';
import {
  Trash2,
  Search,
  X,
  Clock,
  User,
  Sparkles,
  Inbox,
  RefreshCw,
  Star,
  Send,
  MessageSquare,
  FileText,
  CheckSquare,
  Square,
  Lock,
  Unlock,
  Paperclip,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import { contentApi } from '../../../services/api';
import { contentService } from '../../../services/contentService';
import { useApp } from '../../../contexts/AppContext';
import { getSocket } from '../../../services/socketService';
import PaginationControl from './PaginationControl';

// Mẫu trả lời nhanh (Canned replies)
const CANNED_REPLIES = [
  {
    title: 'Cảm ơn & Tiếp nhận',
    text: 'Chào bạn,\nCảm ơn bạn đã gửi liên hệ cho chúng tôi! Chúng tôi đã tiếp nhận thông tin và đang tiến hành kiểm tra/xử lý yêu cầu của bạn.'
  },
  {
    title: 'Hẹn lịch trao đổi hợp tác',
    text: 'Chào bạn,\nCảm ơn bạn đã quan tâm hợp tác. Dự án của bạn rất thú vị! Bạn có thể sắp xếp một buổi trao đổi ngắn qua Google Meet trong tuần này được không?'
  },
  {
    title: 'Đã khắc phục lỗi kỹ thuật',
    text: 'Chào bạn,\nVấn đề bạn báo cáo đã được đội ngũ kỹ thuật kiểm tra và khắc phục xong. Bạn vui lòng làm mới trang (Ctrl+F5) và thử lại giúp mình nhé.'
  },
  {
    title: 'Đóng hội thoại hỗ trợ',
    text: 'Chào bạn,\nVì vấn đề đã được giải đáp đầy đủ, mình xin phép đóng cuộc trao đổi này. Nếu có bất kỳ câu hỏi nào khác, bạn có thể gửi phản hồi tiếp bất cứ lúc nào!'
  }
];

export default function MessagesTab({ messages = [], onMessagesUpdated }) {
  const { t, lang, showToast } = useApp();
  const [searchTerm, setSearchTerm] = useState('');

  // Bộ lọc
  const [filterType, setFilterType] = useState('all'); // 'all' | 'waiting_me' | 'waiting_user' | 'resolved' | 'starred' | 'unassigned' | 'spam'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest'); // 'newest' | 'oldest_unreplied'

  // Tin nhắn đang chọn trên cột phải
  const [selectedMessage, setSelectedMessage] = useState(null);

  // Phân trang & Tùy chọn số lượng dòng (pageSize)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Thao tác hàng loạt (Bulk selection)
  const [selectedIds, setSelectedIds] = useState([]);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);

  // Soạn tin trả lời & ghi chú nội bộ
  const [replyText, setReplyText] = useState('');
  const [replyAttachments, setReplyAttachments] = useState([]);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [closeAfterReply, setCloseAfterReply] = useState(false);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [showCannedDropdown, setShowCannedDropdown] = useState(false);

  const chatBottomRef = useRef(null);
  const fileInputRef = useRef(null);

  // Tự động chọn tin nhắn đầu tiên khi có danh sách hoặc giữ tin hiện tại
  useEffect(() => {
    if (messages.length > 0 && !selectedMessage) {
      handleSelectMessage(messages[0]);
    } else if (selectedMessage) {
      const updated = messages.find((m) => m.id === selectedMessage.id);
      if (updated) setSelectedMessage(updated);
    }
  }, [messages]);

  // Cuộn xuống tin nhắn mới nhất
  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selectedMessage?.replies]);

  // Lắng nghe sự kiện thời gian thực (WebSocket) với Room bảo mật & Auto-refresh dự phòng
  useEffect(() => {
    const socket = getSocket();
    const token = localStorage.getItem('token');

    if (selectedMessage?.id) {
      socket.emit('conversation:join', { id: selectedMessage.id, token });
    }

    const handleMessageUpdated = (payload) => {
      const updatedMsg = payload?.data || payload;
      if (selectedMessage && selectedMessage.id === updatedMsg.id) {
        setSelectedMessage(updatedMsg);
      }
      if (onMessagesUpdated) onMessagesUpdated();
    };

    const handleInboxChanged = () => {
      if (onMessagesUpdated) onMessagesUpdated();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && onMessagesUpdated) {
        onMessagesUpdated();
      }
    };

    socket.on('message:new', handleMessageUpdated);
    socket.on('inbox:changed', handleInboxChanged);
    socket.on('connect', () => {
      if (onMessagesUpdated) onMessagesUpdated();
    });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Polling dự phòng thưa (mỗi 10s)
    const fallbackInterval = setInterval(() => {
      if (onMessagesUpdated) onMessagesUpdated();
    }, 10000);

    return () => {
      if (selectedMessage?.id) {
        socket.emit('conversation:leave', { id: selectedMessage.id });
      }
      socket.off('message:new', handleMessageUpdated);
      socket.off('inbox:changed', handleInboxChanged);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(fallbackInterval);
    };
  }, [selectedMessage?.id, onMessagesUpdated]);

  // Chọn tin nhắn & tự động đánh dấu đã đọc
  const handleSelectMessage = async (msg) => {
    setSelectedMessage(msg);
    setReplyText('');
    setIsInternalNote(false);
    if (!msg.is_read || msg.status === 'new') {
      try {
        await contentApi.updateMessageStatus(msg.id, { is_read: true, status: 'read' });
        setSelectedMessage((prev) => ({ ...prev, is_read: true, status: 'read' }));
        if (onMessagesUpdated) onMessagesUpdated();
      } catch (err) {
        console.error('Lỗi khi đánh dấu đã đọc:', err);
      }
    }
  };

  // Toggle gắn sao
  const handleToggleStar = async (msg, e) => {
    if (e) e.stopPropagation();
    try {
      const nextStar = !msg.is_starred;
      await contentApi.updateMessageStatus(msg.id, { is_starred: nextStar });
      showToast(nextStar ? (lang === 'en' ? 'Message starred!' : 'Đã ghim tin nhắn quan trọng!') : (lang === 'en' ? 'Message unstarred!' : 'Đã bỏ ghim tin nhắn!'));
      if (selectedMessage && selectedMessage.id === msg.id) {
        setSelectedMessage((prev) => ({ ...prev, is_starred: nextStar }));
      }
      if (onMessagesUpdated) onMessagesUpdated();
    } catch (err) {
      console.error(err);
    }
  };

  // Đóng / Mở lại hội thoại
  const handleToggleClose = async (msg, e) => {
    if (e) e.stopPropagation();
    const willClose = !msg.is_closed;
    try {
      await contentApi.updateMessageStatus(msg.id, {
        is_closed: willClose,
        status: willClose ? 'closed' : 'read'
      });
      showToast(willClose ? (lang === 'en' ? 'Conversation closed!' : 'Đã đóng hội thoại thành công!') : (lang === 'en' ? 'Conversation reopened!' : 'Đã mở lại hội thoại!'));
      if (selectedMessage && selectedMessage.id === msg.id) {
        setSelectedMessage((prev) => ({
          ...prev,
          is_closed: willClose,
          status: willClose ? 'closed' : 'read'
        }));
      }
      if (onMessagesUpdated) onMessagesUpdated();
    } catch (err) {
      alert('Lỗi cập nhật trạng thái đóng/mở.');
    }
  };

  // Xóa tin nhắn
  const handleDeleteMessage = async (id, e) => {
    if (e) e.stopPropagation();
    if (!window.confirm(lang === 'en' ? 'Are you sure you want to delete this conversation?' : 'Bạn có chắc chắn muốn xóa hội thoại liên hệ này không?')) return;
    try {
      await contentApi.deleteMessage(id);
      showToast(lang === 'en' ? 'Conversation deleted!' : 'Đã xóa hội thoại thành công!');
      if (selectedMessage && selectedMessage.id === id) {
        setSelectedMessage(null);
      }
      if (onMessagesUpdated) onMessagesUpdated();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Lỗi khi xóa tin nhắn');
    }
  };

  // Upload file đính kèm cho phản hồi Admin
  const handleUploadAttachment = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingAttachment(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await contentService.uploadChatAttachment(formData);
      const fileData = res?.data || res;
      setReplyAttachments((prev) => [...prev, fileData]);
      showToast('Đã tải lên tệp đính kèm!');
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Lỗi khi tải lên tệp đính kèm');
    } finally {
      setIsUploadingAttachment(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Gửi trả lời hoặc ghi chú nội bộ
  const handleSendReply = async (e) => {
    e.preventDefault();
    if ((!replyText.trim() && replyAttachments.length === 0) || !selectedMessage) return;

    setIsSubmittingReply(true);
    try {
      const res = await contentApi.replyMessage(selectedMessage.id, {
        reply_content: replyText.trim(),
        attachments: replyAttachments,
        is_internal: isInternalNote,
        close_after_reply: closeAfterReply
      });
      const updated = res?.data || res;
      showToast(isInternalNote ? 'Đã lưu ghi chú nội bộ!' : 'Đã gửi phản hồi đến người dùng!');
      setSelectedMessage(updated);
      setReplyText('');
      setReplyAttachments([]);
      setIsInternalNote(false);
      setCloseAfterReply(false);
      if (onMessagesUpdated) onMessagesUpdated();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Lỗi khi gửi phản hồi');
    } finally {
      setIsSubmittingReply(false);
    }
  };

  // Thao tác hàng loạt (Bulk actions)
  const handleSelectAll = () => {
    if (selectedIds.length === filteredMessages.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredMessages.map((m) => m.id));
    }
  };

  const handleToggleSelectId = (id, e) => {
    e.stopPropagation();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkAction = async (action) => {
    if (!selectedIds.length) return;
    if (action === 'delete' && !window.confirm(`Bạn có chắc muốn xóa ${selectedIds.length} tin nhắn đã chọn?`)) return;

    setIsBulkProcessing(true);
    try {
      await contentApi.bulkMessageAction({ ids: selectedIds, action });
      showToast(`Đã áp dụng thao tác thành công cho ${selectedIds.length} tin nhắn!`);
      setSelectedIds([]);
      if (onMessagesUpdated) onMessagesUpdated();
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Lỗi thao tác hàng loạt');
    } finally {
      setIsBulkProcessing(false);
    }
  };

  // Tính toán SLA: Số ngày từ khi gửi hoặc chưa phản hồi
  const getSlaBadge = (msg) => {
    if (msg.is_closed || msg.status === 'replied') return null;
    if (!msg.created_at) return null;

    const created = new Date(msg.created_at);
    const now = new Date();
    const diffHours = (now - created) / (1000 * 60 * 60);

    if (diffHours >= 48) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-rose-50 text-rose-700 border border-rose-300 dark:bg-[#f7768e]/10 dark:text-[#f7768e] dark:border-[#f7768e]/40">
          <AlertTriangle className="w-3 h-3" />
          <span>{lang === 'en' ? 'SLA Overdue (2d+)' : 'SLA Quá hạn (2d+)'}</span>
        </span>
      );
    }
    if (diffHours >= 24) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-sm bg-amber-50 text-amber-700 border border-amber-300 dark:bg-[#e0af68]/10 dark:text-[#e0af68] dark:border-[#e0af68]/40">
          <Clock className="w-3 h-3" />
          <span>{lang === 'en' ? 'Waiting 1d' : 'Chờ 1 ngày'}</span>
        </span>
      );
    }
    return null;
  };

  // Lọc tin nhắn
  const filteredMessages = messages
    .filter((msg) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        (msg.name && msg.name.toLowerCase().includes(q)) ||
        (msg.email && msg.email.toLowerCase().includes(q)) ||
        (msg.subject && msg.subject.toLowerCase().includes(q)) ||
        (msg.message && msg.message.toLowerCase().includes(q));

      if (!matchesSearch) return false;
      if (categoryFilter !== 'all' && msg.category !== categoryFilter) return false;

      if (filterType === 'waiting_me') return !msg.is_closed && (msg.status === 'new' || msg.status === 'read');
      if (filterType === 'waiting_user') return !msg.is_closed && msg.status === 'replied';
      if (filterType === 'resolved') return msg.is_closed || msg.status === 'closed';
      if (filterType === 'starred') return msg.is_starred;
      if (filterType === 'spam') return msg.status === 'spam';
      if (filterType === 'unassigned') return !msg.assigned_to;

      return true;
    })
    .sort((a, b) => {
      if (sortOrder === 'oldest_unreplied') {
        const aReplied = a.status === 'replied' || a.is_closed ? 1 : 0;
        const bReplied = b.status === 'replied' || b.is_closed ? 1 : 0;
        if (aReplied !== bReplied) return aReplied - bReplied;
        return new Date(a.created_at) - new Date(b.created_at);
      }
      return new Date(b.created_at) - new Date(a.created_at);
    });

  // Reset trang 1 khi lọc hoặc đổi pageSize
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterType, categoryFilter, sortOrder, pageSize]);

  // Dữ liệu phân trang
  const paginatedMessages = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredMessages.slice(start, start + pageSize);
  }, [filteredMessages, currentPage, pageSize]);

  return (
    <div className="space-y-4 font-mono text-zinc-900 dark:text-[#c0caf5]">
      {/* Top Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] p-3 rounded">
        {/* Quick Filter Tabs (6 filters) */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[
            { id: 'all', label: lang === 'en' ? 'All' : 'Tất cả', count: messages.length },
            { id: 'waiting_me', label: 'Chờ tôi trả lời', count: messages.filter((m) => !m.is_closed && (m.status === 'new' || m.status === 'read')).length },
            { id: 'waiting_user', label: 'Chờ User', count: messages.filter((m) => !m.is_closed && m.status === 'replied').length },
            { id: 'resolved', label: 'Đã giải quyết', count: messages.filter((m) => m.is_closed).length },
            { id: 'starred', label: 'Gắn sao', count: messages.filter((m) => m.is_starred).length },
            { id: 'spam', label: 'Spam', count: messages.filter((m) => m.status === 'spam').length }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterType(tab.id)}
              className={`px-2.5 py-1.5 rounded border font-semibold transition-colors flex items-center gap-1.5 ${
                filterType === tab.id
                  ? 'bg-blue-600 text-white border-blue-600 dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:border-[#7aa2f7] font-bold'
                  : 'bg-zinc-50 dark:bg-[#1a1b26] border-zinc-300 dark:border-[#292e42] text-zinc-700 dark:text-[#828bb8] hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-sm font-mono ${
                  filterType === tab.id
                    ? 'bg-blue-700 dark:bg-[#1a1b26]/20 text-white dark:text-[#1a1b26]'
                    : 'bg-zinc-200 dark:bg-[#1e202f] text-zinc-700 dark:text-[#c0caf5]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search & Sort Controls */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-[#828bb8]" />
            <input
              type="text"
              placeholder="Tìm kiếm..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs rounded bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/60 focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] w-44 sm:w-56"
            />
          </div>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          >
            <option value="newest">Mới nhất trước</option>
            <option value="oldest_unreplied">Cũ nhất chưa trả lời (SLA)</option>
          </select>
        </div>
      </div>

      {/* Bulk Action Bar (Hiển thị khi có chọn ít nhất 1 tin) */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 px-4 bg-blue-50 dark:bg-[#7aa2f7]/10 border border-blue-300 dark:border-[#7aa2f7]/40 rounded text-xs text-blue-900 dark:text-[#7aa2f7]">
          <div className="flex items-center gap-2 font-bold">
            <CheckSquare className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
            <span>
              Đã chọn <strong>[{selectedIds.length}]</strong> cuộc hội thoại
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleBulkAction('mark_read')}
              disabled={isBulkProcessing}
              className="px-2.5 py-1 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-zinc-800 dark:text-[#c0caf5] font-semibold transition-colors"
            >
              Đánh dấu đã đọc
            </button>
            <button
              onClick={() => handleBulkAction('resolve')}
              disabled={isBulkProcessing}
              className="px-2.5 py-1 rounded border border-emerald-300 dark:border-[#9ece6a]/40 bg-emerald-50 dark:bg-[#9ece6a]/10 hover:bg-emerald-100 dark:hover:bg-[#9ece6a]/20 text-emerald-700 dark:text-[#9ece6a] font-semibold transition-colors"
            >
              Đã giải quyết (Đóng)
            </button>
            <button
              onClick={() => handleBulkAction('spam')}
              disabled={isBulkProcessing}
              className="px-2.5 py-1 rounded border border-amber-300 dark:border-[#e0af68]/40 bg-amber-50 dark:bg-[#e0af68]/10 hover:bg-amber-100 dark:hover:bg-[#e0af68]/20 text-amber-700 dark:text-[#e0af68] font-semibold transition-colors"
            >
              Đánh dấu Spam
            </button>
            <button
              onClick={() => handleBulkAction('delete')}
              disabled={isBulkProcessing}
              className="px-2.5 py-1 rounded border border-rose-300 dark:border-[#f7768e]/40 bg-rose-50 dark:bg-[#f7768e]/10 hover:bg-rose-100 dark:hover:bg-[#f7768e]/20 text-rose-700 dark:text-[#f7768e] font-semibold transition-colors"
            >
              Xóa
            </button>
            <button
              onClick={() => setSelectedIds([])}
              className="p-1 text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] transition-colors"
              title="Bỏ chọn tất cả"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2-Column Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded overflow-hidden min-h-[640px]">
        {/* Left Column: Conversation List (5 cols) */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-zinc-300 dark:border-[#292e42] flex flex-col bg-white dark:bg-[#24283b]">
          {/* Header of List */}
          <div className="px-3.5 py-2.5 border-b border-zinc-300 dark:border-[#292e42] flex items-center justify-between text-xs text-zinc-600 dark:text-[#828bb8] bg-zinc-100 dark:bg-[#1e202f]">
            <button
              onClick={handleSelectAll}
              className="flex items-center gap-2 font-bold hover:text-zinc-900 dark:hover:text-[#c0caf5] transition-colors"
            >
              {selectedIds.length === filteredMessages.length && filteredMessages.length > 0 ? (
                <CheckSquare className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
              ) : (
                <Square className="w-4 h-4 text-zinc-500 dark:text-[#828bb8]" />
              )}
              <span>Chọn tất cả [{filteredMessages.length}]</span>
            </button>
          </div>

          {/* List items */}
          <div className="flex-1 overflow-y-auto divide-y divide-zinc-200 dark:divide-[#292e42] max-h-[560px]">
            {filteredMessages.length === 0 ? (
              <div className="p-12 text-center text-xs text-zinc-500 dark:text-[#828bb8] space-y-2">
                <Inbox className="w-8 h-8 mx-auto text-zinc-400 dark:text-[#828bb8] stroke-1" />
                <p>Không có tin nhắn nào trong mục này</p>
              </div>
            ) : (
              paginatedMessages.map((msg) => {
                const isSelected = selectedMessage?.id === msg.id;
                const isChecked = selectedIds.includes(msg.id);
                const slaBadge = getSlaBadge(msg);

                return (
                  <div
                    key={msg.id}
                    onClick={() => handleSelectMessage(msg)}
                    className={`w-full text-left p-3.5 transition-colors flex items-start gap-3 relative cursor-pointer group ${
                      isSelected
                        ? 'bg-blue-50/80 dark:bg-[#7aa2f7]/10 border-l-4 border-l-blue-600 dark:border-l-[#7aa2f7]'
                        : 'hover:bg-zinc-50 dark:hover:bg-[#1e202f] border-l-4 border-l-transparent'
                    } ${!msg.is_read && !isSelected ? 'bg-zinc-50 dark:bg-[#1e202f]/60' : ''}`}
                  >
                    {/* Checkbox */}
                    <div
                      onClick={(e) => handleToggleSelectId(msg.id, e)}
                      className="pt-0.5 text-zinc-400 dark:text-[#828bb8] hover:text-zinc-700 dark:hover:text-[#c0caf5]"
                    >
                      {isChecked ? (
                        <CheckSquare className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </div>

                    {/* Content preview */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 truncate">
                          {!msg.is_read && (
                            <span className="w-2 h-2 rounded-full bg-blue-600 dark:bg-[#7aa2f7] shrink-0" />
                          )}
                          <span
                            className={`text-xs truncate ${
                              !msg.is_read ? 'font-bold text-zinc-900 dark:text-[#c0caf5]' : 'font-semibold text-zinc-700 dark:text-[#c0caf5]/90'
                            }`}
                          >
                            {msg.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => handleToggleStar(msg, e)}
                            className={`p-0.5 rounded-sm transition-colors ${
                              msg.is_starred
                                ? 'text-amber-500 dark:text-[#e0af68]'
                                : 'text-zinc-400 hover:text-zinc-600 dark:text-[#828bb8] dark:hover:text-[#e0af68]'
                            }`}
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                msg.is_starred ? 'fill-amber-500 dark:fill-[#e0af68]' : ''
                              }`}
                            />
                          </button>
                          <span className="text-[10px] text-zinc-500 dark:text-[#828bb8] font-mono">
                            {msg.created_at ? new Date(msg.created_at).toLocaleDateString('vi-VN') : ''}
                          </span>
                        </div>
                      </div>

                      <h4
                        className={`text-xs line-clamp-1 ${
                          !msg.is_read ? 'font-bold text-zinc-900 dark:text-[#7aa2f7]' : 'font-medium text-zinc-800 dark:text-[#c0caf5]'
                        }`}
                      >
                        {msg.subject || 'Liên hệ không có tiêu đề'}
                      </h4>

                      <p className="text-[11px] text-zinc-600 dark:text-[#828bb8] line-clamp-2 leading-relaxed">
                        {msg.message}
                      </p>

                      {/* Badges: SLA, Closed, Replied */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {slaBadge}
                        {msg.is_closed ? (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-sm bg-zinc-100 dark:bg-[#1a1b26] text-zinc-600 dark:text-[#828bb8] border border-zinc-300 dark:border-[#292e42] flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5" />
                            <span>Đã đóng</span>
                          </span>
                        ) : msg.status === 'replied' ? (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-sm bg-emerald-50 dark:bg-[#9ece6a]/10 text-emerald-700 dark:text-[#9ece6a] border border-emerald-300 dark:border-[#9ece6a]/40">
                            Đã trả lời
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-sm bg-blue-50 dark:bg-[#7aa2f7]/10 text-blue-700 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40">
                            Cần phản hồi
                          </span>
                        )}
                        {msg.category && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-zinc-100 dark:bg-[#1a1b26] text-purple-700 dark:text-[#bb9af7] font-mono border border-zinc-300 dark:border-[#292e42]">
                            #{msg.category}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Phân trang cột hội thoại */}
          <PaginationControl
            currentPage={currentPage}
            pageSize={pageSize}
            totalItems={filteredMessages.length}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            itemLabel="hội thoại"
            itemLabelEn="threads"
            className="rounded-none border-t border-r-0 border-l-0 border-b-0 border-zinc-300 dark:border-[#292e42]"
          />
        </div>

        {/* Right Column: Detail, Chat History & Quick Reply (7 cols) */}
        <div className="lg:col-span-7 flex flex-col bg-zinc-50 dark:bg-[#1a1b26]">
          {selectedMessage ? (
            <>
              {/* Header: User metadata & actions */}
              <div className="p-4 border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5] line-clamp-1">
                      $ {selectedMessage.subject || 'Trao đổi liên hệ'}
                    </h3>
                    {selectedMessage.is_closed ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-zinc-200 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#828bb8] font-bold shrink-0 border border-zinc-300 dark:border-[#292e42]">
                        [Đã đóng]
                      </span>
                    ) : (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-emerald-50 dark:bg-[#9ece6a]/10 text-emerald-700 dark:text-[#9ece6a] font-bold shrink-0 border border-emerald-300 dark:border-[#9ece6a]/40">
                        [Đang mở]
                      </span>
                    )}
                  </div>

                  {/* Thông tin người dùng */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-600 dark:text-[#828bb8]">
                    <span className="flex items-center gap-1 text-zinc-900 dark:text-[#c0caf5] font-semibold">
                      <User className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                      {selectedMessage.name} ({selectedMessage.email})
                    </span>
                    {selectedMessage.user_info && (
                      <span className="text-blue-700 dark:text-[#7aa2f7] font-semibold">
                        • {selectedMessage.user_info.total_conversations} hội thoại trước
                      </span>
                    )}
                    {selectedMessage.ip_address && (
                      <span className="font-mono text-zinc-500 dark:text-[#828bb8]">
                        • IP: {selectedMessage.ip_address}
                      </span>
                    )}
                    {selectedMessage.device_type && (
                      <span className="text-zinc-500 dark:text-[#828bb8]">
                        • {selectedMessage.device_type}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions: Close/Reopen, Star, Delete */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleToggleClose(selectedMessage)}
                    className="px-2.5 py-1.5 text-xs font-bold rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors flex items-center gap-1"
                    title={selectedMessage.is_closed ? 'Mở lại hội thoại' : 'Đóng hội thoại'}
                  >
                    {selectedMessage.is_closed ? (
                      <Unlock className="w-3.5 h-3.5 text-emerald-600 dark:text-[#9ece6a]" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-zinc-500 dark:text-[#828bb8]" />
                    )}
                    <span className="hidden sm:inline">{selectedMessage.is_closed ? 'Mở lại' : 'Đóng'}</span>
                  </button>

                  <button
                    onClick={() => handleToggleStar(selectedMessage)}
                    className="p-1.5 rounded text-zinc-500 dark:text-[#828bb8] hover:text-amber-500 dark:hover:text-[#e0af68] bg-white dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] hover:border-amber-400 dark:hover:border-[#e0af68] transition-colors"
                    title="Ghim tin nhắn"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        selectedMessage.is_starred
                          ? 'fill-amber-500 text-amber-500 dark:fill-[#e0af68] dark:text-[#e0af68]'
                          : ''
                      }`}
                    />
                  </button>

                  <button
                    onClick={() => handleDeleteMessage(selectedMessage.id)}
                    className="p-1.5 rounded text-zinc-500 dark:text-[#828bb8] hover:text-rose-600 dark:hover:text-[#f7768e] bg-white dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] hover:border-rose-400 dark:hover:border-[#f7768e] transition-colors"
                    title="Xóa hội thoại"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Chat Thread history */}
              <div className="flex-1 p-5 overflow-y-auto space-y-4 max-h-[440px]">
                {/* 1. Tin nhắn gốc ban đầu */}
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] flex items-center justify-center font-bold text-xs shrink-0">
                    {selectedMessage.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="max-w-[85%] space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-zinc-900 dark:text-[#c0caf5]">
                        {selectedMessage.name} (Khách / Người gửi)
                      </span>
                      <span className="text-[10px] text-zinc-500 dark:text-[#828bb8] font-mono">
                        {selectedMessage.created_at ? new Date(selectedMessage.created_at).toLocaleString('vi-VN') : ''}
                      </span>
                    </div>
                    <div className="p-3.5 rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-xs text-zinc-800 dark:text-[#c0caf5] leading-relaxed whitespace-pre-wrap">
                      {selectedMessage.message && <div>{selectedMessage.message}</div>}
                      {selectedMessage.attachments && selectedMessage.attachments.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-zinc-200 dark:border-[#292e42] flex flex-wrap gap-2">
                          {selectedMessage.attachments.map((att, idx) => {
                            const isImg =
                              att.file_type === 'image' ||
                              /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(att.filename || '');
                            if (isImg) {
                              return (
                                <a
                                  key={idx}
                                  href={att.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="group block relative rounded overflow-hidden border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
                                >
                                  <img
                                    src={att.url}
                                    alt={att.filename || 'Ảnh đính kèm'}
                                    className="max-h-44 max-w-[240px] w-auto h-auto object-contain"
                                    loading="lazy"
                                  />
                                </a>
                              );
                            }
                            return (
                              <a
                                key={idx}
                                href={att.url}
                                target="_blank"
                                rel="noreferrer"
                                download={att.filename}
                                className="flex items-center gap-2 p-2 rounded bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-800 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors max-w-xs"
                              >
                                <FileText className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7] shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold truncate">{att.filename}</p>
                                  {att.file_size && (
                                    <p className="text-[10px] text-zinc-500 dark:text-[#828bb8] font-mono">
                                      {(att.file_size / 1024).toFixed(0)} KB
                                    </p>
                                  )}
                                </div>
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Các lượt trao đổi & Ghi chú nội bộ */}
                {selectedMessage.replies &&
                  selectedMessage.replies.map((reply) => {
                    const isUser = reply.sender_type === 'user';
                    const isInternal = reply.is_internal;

                    return (
                      <div
                        key={reply.id}
                        className={`flex items-start gap-3 ${isUser ? '' : 'flex-row-reverse'}`}
                      >
                        <div
                          className={`w-8 h-8 rounded flex items-center justify-center font-bold text-xs shrink-0 ${
                            isInternal
                              ? 'bg-amber-600 dark:bg-[#e0af68] text-white dark:text-[#1a1b26]'
                              : isUser
                                ? 'bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26]'
                                : 'bg-emerald-600 dark:bg-[#9ece6a] text-white dark:text-[#1a1b26]'
                          }`}
                        >
                          {isInternal ? (
                            <FileText className="w-4 h-4" />
                          ) : isUser ? (
                            'U'
                          ) : (
                            <ShieldCheck className="w-4 h-4" />
                          )}
                        </div>

                        <div className={`max-w-[85%] space-y-1 ${isUser ? '' : 'items-end flex flex-col'}`}>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-zinc-800 dark:text-[#c0caf5] flex items-center gap-1.5">
                              {isInternal ? 'Ghi chú nội bộ (Chỉ Admin thấy)' : isUser ? 'Người dùng' : 'Admin'}
                              {isInternal && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-amber-50 dark:bg-[#e0af68]/10 text-amber-700 dark:text-[#e0af68] border border-amber-300 dark:border-[#e0af68]/40 font-mono">
                                  [Internal]
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] text-zinc-500 dark:text-[#828bb8] font-mono">
                              {reply.sent_at
                                ? new Date(reply.sent_at).toLocaleTimeString('vi-VN', {
                                    hour: '2-digit',
                                    minute: '2-digit'
                                  })
                                : ''}
                            </span>
                          </div>

                          <div
                            className={`p-3.5 rounded text-xs leading-relaxed whitespace-pre-wrap font-mono ${
                              isInternal
                                ? 'bg-amber-50 dark:bg-[#e0af68]/10 border border-amber-300 dark:border-[#e0af68]/40 text-amber-900 dark:text-[#e0af68] italic'
                                : isUser
                                  ? 'bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-zinc-800 dark:text-[#c0caf5]'
                                  : 'bg-emerald-50 dark:bg-[#9ece6a]/10 border border-emerald-300 dark:border-[#9ece6a]/40 text-emerald-950 dark:text-[#9ece6a]'
                            }`}
                          >
                            {reply.reply_content && <div>{reply.reply_content}</div>}
                            {reply.attachments && reply.attachments.length > 0 && (
                              <div className="mt-2.5 pt-2 border-t border-zinc-200 dark:border-[#292e42] flex flex-wrap gap-2">
                                {reply.attachments.map((att, idx) => {
                                  const isImg =
                                    att.file_type === 'image' ||
                                    /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(att.filename || '');
                                  if (isImg) {
                                    return (
                                      <a
                                        key={idx}
                                        href={att.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="group block relative rounded overflow-hidden border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
                                      >
                                        <img
                                          src={att.url}
                                          alt={att.filename || 'Ảnh đính kèm'}
                                          className="max-h-44 max-w-[240px] w-auto h-auto object-contain"
                                          loading="lazy"
                                        />
                                      </a>
                                    );
                                  }
                                  return (
                                    <a
                                      key={idx}
                                      href={att.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      download={att.filename}
                                      className="flex items-center gap-2 p-2 rounded bg-white dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-800 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors max-w-xs"
                                    >
                                      <FileText className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7] shrink-0" />
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs font-semibold truncate">{att.filename}</p>
                                        {att.file_size && (
                                          <p className="text-[10px] text-zinc-500 dark:text-[#828bb8] font-mono">
                                            {(att.file_size / 1024).toFixed(0)} KB
                                          </p>
                                        )}
                                      </div>
                                    </a>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                <div ref={chatBottomRef} />
              </div>

              {/* Quick Reply & Note Composer */}
              <div className="p-3.5 border-t border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] space-y-2.5">
                {/* Tool bar: Canned replies, Internal Note toggle, Close checkbox */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Mode Toggle: Trả lời công khai vs Ghi chú nội bộ */}
                    <div className="flex rounded bg-zinc-100 dark:bg-[#1a1b26] p-0.5 border border-zinc-300 dark:border-[#292e42] text-xs">
                      <button
                        type="button"
                        onClick={() => setIsInternalNote(false)}
                        className={`px-3 py-1 rounded-sm font-bold transition-colors ${
                          !isInternalNote
                            ? 'bg-blue-600 text-white dark:bg-[#7aa2f7] dark:text-[#1a1b26]'
                            : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                        }`}
                      >
                        Trả lời User
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsInternalNote(true)}
                        className={`px-3 py-1 rounded-sm font-bold transition-colors flex items-center gap-1 ${
                          isInternalNote
                            ? 'bg-amber-600 text-white dark:bg-[#e0af68] dark:text-[#1a1b26]'
                            : 'text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]'
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Ghi chú nội bộ</span>
                      </button>
                    </div>

                    {/* Mẫu trả lời nhanh dropdown */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowCannedDropdown(!showCannedDropdown)}
                        className="px-2.5 py-1 text-xs rounded bg-zinc-50 dark:bg-[#1a1b26] hover:border-amber-500 dark:hover:border-[#e0af68] text-zinc-700 dark:text-[#c0caf5] border border-zinc-300 dark:border-[#292e42] flex items-center gap-1 font-semibold transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-[#e0af68]" />
                        <span>Mẫu trả lời nhanh</span>
                      </button>

                      {showCannedDropdown && (
                        <div className="absolute left-0 bottom-full mb-2 w-72 bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#7aa2f7]/60 rounded z-30 p-1.5 space-y-1">
                          <p className="text-[10px] text-zinc-500 dark:text-[#828bb8] px-2 py-1 font-bold uppercase tracking-wider border-b border-zinc-200 dark:border-[#292e42]">
                            Chọn câu trả lời có sẵn:
                          </p>
                          {CANNED_REPLIES.map((canned, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setReplyText(canned.text);
                                setShowCannedDropdown(false);
                              }}
                              className="w-full text-left p-2 rounded-sm hover:bg-zinc-100 dark:hover:bg-[#1e202f] text-xs text-zinc-800 dark:text-[#c0caf5] transition-colors"
                            >
                              <p className="font-bold text-blue-600 dark:text-[#7aa2f7]">{canned.title}</p>
                              <p className="text-[10px] text-zinc-500 dark:text-[#828bb8] line-clamp-1">{canned.text}</p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Tùy chọn đóng hội thoại sau khi trả lời */}
                  {!isInternalNote && (
                    <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-[#828bb8] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={closeAfterReply}
                        onChange={(e) => setCloseAfterReply(e.target.checked)}
                        className="rounded-sm bg-zinc-100 dark:bg-[#1a1b26] border-zinc-300 dark:border-[#292e42] accent-blue-600 dark:accent-[#7aa2f7] focus:ring-0"
                      />
                      <span>Đóng hội thoại sau khi gửi</span>
                    </label>
                  )}
                </div>

                {/* Pending Attachment Preview Chips */}
                {replyAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {replyAttachments.map((att, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-xs text-zinc-800 dark:text-[#c0caf5]"
                      >
                        <Paperclip className="w-3 h-3 text-blue-600 dark:text-[#7aa2f7] shrink-0" />
                        <span className="truncate max-w-[160px]">{att.filename}</span>
                        <button
                          type="button"
                          onClick={() => setReplyAttachments((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-zinc-500 dark:text-[#828bb8] hover:text-rose-600 dark:hover:text-[#f7768e] transition-colors"
                          title="Xóa tệp"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Input Textarea & Send button */}
                <form onSubmit={handleSendReply} className="flex gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleUploadAttachment}
                    className="hidden"
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip,.rar,.tar,.gz"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingAttachment || isSubmittingReply}
                    className="px-3 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-zinc-700 dark:text-[#c0caf5] flex items-center justify-center transition-colors shrink-0 disabled:opacity-50"
                    title="Đính kèm ảnh hoặc tệp"
                  >
                    {isUploadingAttachment ? (
                      <RefreshCw className="w-4 h-4 animate-spin text-blue-600 dark:text-[#7aa2f7]" />
                    ) : (
                      <Paperclip className="w-4 h-4" />
                    )}
                  </button>
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={
                      isInternalNote
                        ? 'Nhập ghi chú nội bộ (chỉ quản trị viên thấy, không gửi tới người dùng)...'
                        : 'Nhập nội dung phản hồi gửi tới người dùng...'
                    }
                    className={`flex-1 p-2.5 text-xs rounded border text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/60 focus:outline-none transition-colors resize-none ${
                      isInternalNote
                        ? 'bg-amber-50/50 dark:bg-[#e0af68]/10 border-amber-300 dark:border-[#e0af68]/50 focus:border-amber-600 dark:focus:border-[#e0af68]'
                        : 'bg-zinc-50 dark:bg-[#1a1b26] border-zinc-300 dark:border-[#292e42] focus:border-blue-600 dark:focus:border-[#7aa2f7]'
                    }`}
                    disabled={isSubmittingReply}
                  />
                  <button
                    type="submit"
                    disabled={isSubmittingReply || (!replyText.trim() && replyAttachments.length === 0)}
                    className={`px-4 rounded font-bold text-xs flex flex-col items-center justify-center gap-1 transition-colors shrink-0 disabled:opacity-50 ${
                      isInternalNote
                        ? 'bg-amber-600 hover:bg-amber-700 dark:bg-[#e0af68] dark:text-[#1a1b26] text-white'
                        : 'bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:text-[#1a1b26] text-white'
                    }`}
                  >
                    {isSubmittingReply ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>{isInternalNote ? 'Lưu' : 'Gửi'}</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-zinc-500 dark:text-[#828bb8] p-8 text-center space-y-2">
              <MessageSquare className="w-10 h-10 stroke-1 text-zinc-400 dark:text-[#828bb8]" />
              <p className="text-xs">Chọn một cuộc hội thoại bên trái để xem nội dung và trả lời</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
