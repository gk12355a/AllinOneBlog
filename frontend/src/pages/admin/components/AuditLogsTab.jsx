import React, { useState, useEffect } from 'react';
import {
  History,
  Search,
  RefreshCw,
  Laptop,
  Smartphone,
  Tablet,
  HelpCircle,
  Copy,
  Check
} from 'lucide-react';
import userService from '../../../services/userService';
import { useApp } from '../../../contexts/AppContext';
import PaginationControl from './PaginationControl';

export default function AuditLogsTab() {
  const { lang } = useApp();
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [featureFilter, setFeatureFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [copiedIp, setCopiedIp] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');

  const fetchLogs = async (currentPage = 1, currentLimit = pageSize) => {
    try {
      setLoading(true);
      const res = await userService.getAuditLogs({
        page: currentPage,
        per_page: currentLimit,
        feature: featureFilter,
        status: statusFilter,
        q: search
      });
      const data = res?.data || res;
      if (data?.items) {
        setLogs(data.items);
        setTotal(data.total || 0);
        setPage(data.page || 1);
        setTotalPages(data.total_pages || 1);
      }
      const now = new Date();
      setLastUpdated(now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs(page, pageSize);
  }, [page, pageSize, featureFilter, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchLogs(1);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedIp(text);
    setTimeout(() => setCopiedIp(''), 2000);
  };

  // Format tổng số bản ghi (ví dụ 177.45K nếu lớn hoặc 177.450)
  const formatTotal = (num) => {
    if (num >= 1000) {
      return (num / 1000).toFixed(2) + 'K';
    }
    return num.toLocaleString('vi-VN');
  };

  // Helper render device icon & badge
  const renderDeviceBadge = (deviceType, browserName, osName) => {
    let Icon = HelpCircle;
    let colorClass = 'text-zinc-500 dark:text-[#828bb8]';

    switch (deviceType?.toLowerCase()) {
      case 'desktop':
        Icon = Laptop;
        colorClass = 'text-zinc-600 dark:text-[#828bb8]';
        break;
      case 'mobile':
        Icon = Smartphone;
        colorClass = 'text-blue-600 dark:text-[#7aa2f7]';
        break;
      case 'tablet':
        Icon = Tablet;
        colorClass = 'text-amber-600 dark:text-[#e0af68]';
        break;
      default:
        Icon = HelpCircle;
    }

    const label =
      [deviceType, osName, browserName]
        .filter(Boolean)
        .filter((x) => x !== 'Unknown')
        .join(' • ') ||
      deviceType ||
      'Unknown';

    return (
      <span
        className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-sm bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-200 dark:border-[#292e42] text-[10px] text-zinc-600 dark:text-[#828bb8] font-medium"
        title={lang === 'en' ? `Device: ${deviceType} | OS: ${osName} | Browser: ${browserName}` : `Thiết bị: ${deviceType} | HĐH: ${osName} | Trình duyệt: ${browserName}`}
      >
        <Icon className={`w-3 h-3 ${colorClass}`} />
        <span>{label}</span>
      </span>
    );
  };

  return (
    <div className="space-y-5 font-mono text-zinc-900 dark:text-[#c0caf5]">
      {/* Header Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded gap-4">
        <div className="flex items-center gap-3">
          <h2 className="text-sm sm:text-base font-bold tracking-wider uppercase text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2">
            <span className="text-blue-600 dark:text-[#7aa2f7]">$</span>
            <History className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
            <span>{lang === 'en' ? 'Activity Logs' : 'Nhật ký hoạt động'}</span>
          </h2>
          <span className="text-xs font-bold px-2 py-0.5 rounded-sm border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1a1b26] text-blue-700 dark:text-[#7aa2f7] font-mono">
            [{formatTotal(total)}]
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-[#828bb8]">
          {lastUpdated && <span>{lang === 'en' ? `updated ${lastUpdated}` : `cập nhật ${lastUpdated}`}</span>}
          <button
            type="button"
            onClick={() => fetchLogs(page)}
            disabled={loading}
            className="p-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-zinc-700 dark:text-[#c0caf5] transition-colors"
            title={lang === 'en' ? 'Refresh data' : 'Làm mới dữ liệu'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-[#24283b] p-3 rounded border border-zinc-300 dark:border-[#292e42]"
      >
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'en' ? 'Search by action, user, IP, reason...' : 'Tìm theo hành động, người dùng, IP, lý do...'}
            className="w-full pl-9 pr-3 py-1.5 rounded text-xs bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/60 focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={featureFilter}
            onChange={(e) => { setFeatureFilter(e.target.value); setPage(1); }}
            className="px-3 py-1.5 rounded text-xs bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          >
            <option value="all">{lang === 'en' ? 'All features' : 'Tất cả tính năng'}</option>
            <option value="Xác thực">{lang === 'en' ? 'Authentication' : 'Xác thực'}</option>
            <option value="Quản trị người dùng">{lang === 'en' ? 'User Management' : 'Quản trị người dùng'}</option>
            <option value="Quản lý bài viết">{lang === 'en' ? 'Post Management' : 'Quản lý bài viết'}</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="px-3 py-1.5 rounded text-xs bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          >
            <option value="all">{lang === 'en' ? 'All results' : 'Tất cả kết quả'}</option>
            <option value="success">{lang === 'en' ? 'Success' : 'Thành công'}</option>
            <option value="failed">{lang === 'en' ? 'Failed' : 'Thất bại'}</option>
          </select>
        </div>
      </form>

      {/* Audit Log Table (8 columns) */}
      <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] text-zinc-600 dark:text-[#828bb8] text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3 px-3 w-14 text-center">STT</th>
                <th className="py-3 px-4 min-w-[220px]">{lang === 'en' ? 'Action' : 'Hành động'}</th>
                <th className="py-3 px-3 w-28">{lang === 'en' ? 'Result' : 'Kết quả'}</th>
                <th className="py-3 px-3 w-32">{lang === 'en' ? 'Feature' : 'Tính năng'}</th>
                <th className="py-3 px-3 w-32">{lang === 'en' ? 'User' : 'Người dùng'}</th>
                <th className="py-3 px-4 min-w-[200px]">{lang === 'en' ? 'Failure Reason' : 'Lý do thất bại'}</th>
                <th className="py-3 px-3 w-36">{lang === 'en' ? 'IP Address' : 'Địa chỉ IP'}</th>
                <th className="py-3 px-4 w-40 text-right">{lang === 'en' ? 'Time' : 'Thời gian'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-[#292e42]">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-16 text-zinc-500 dark:text-[#828bb8]">
                    <div className="inline-block animate-spin w-6 h-6 border-2 border-blue-600 dark:border-[#7aa2f7] border-t-transparent rounded-full mb-2"></div>
                    <p>$ loading audit logs...</p>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-16 text-zinc-500 dark:text-[#828bb8]">
                    <History className="w-8 h-8 mx-auto stroke-1 mb-2 text-zinc-400 dark:text-[#828bb8]" />
                    <p>{lang === 'en' ? 'No matching activity logs.' : 'Không có nhật ký hoạt động nào phù hợp.'}</p>
                  </td>
                </tr>
              ) : (
                logs.map((log, index) => {
                  const isSuccess = log.status === 'success';
                  const rowNumber = (page - 1) * 20 + index + 1;

                  return (
                    <tr key={log.id} className="hover:bg-zinc-50 dark:hover:bg-[#1e202f] transition-colors">
                      {/* STT */}
                      <td className="py-3 px-3 text-center text-zinc-500 dark:text-[#828bb8] font-mono">
                        {rowNumber}
                      </td>

                      {/* Hành động */}
                      <td className="py-3 px-4 text-zinc-900 dark:text-[#c0caf5] font-semibold">
                        <span className="line-clamp-2" title={log.action}>
                          {log.action}
                        </span>
                      </td>

                      {/* Kết quả */}
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-[11px] font-bold border ${
                            isSuccess
                              ? 'text-emerald-700 dark:text-[#9ece6a] bg-emerald-50 dark:bg-[#9ece6a]/10 border-emerald-300 dark:border-[#9ece6a]/40'
                              : 'text-rose-700 dark:text-[#f7768e] bg-rose-50 dark:bg-[#f7768e]/10 border-rose-300 dark:border-[#f7768e]/40'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSuccess ? 'bg-emerald-600 dark:bg-[#9ece6a]' : 'bg-rose-600 dark:bg-[#f7768e]'
                            }`}
                          />
                          <span>{isSuccess ? (lang === 'en' ? 'Success' : 'Thành công') : (lang === 'en' ? 'Failed' : 'Thất bại')}</span>
                        </span>
                      </td>

                      {/* Tính năng */}
                      <td className="py-3 px-3 text-zinc-600 dark:text-[#828bb8]">
                        {log.feature}
                      </td>

                      {/* Người dùng */}
                      <td className="py-3 px-3 text-purple-700 dark:text-[#bb9af7] font-mono font-medium">
                        {log.username || '-'}
                      </td>

                      {/* Lý do thất bại */}
                      <td className="py-3 px-4 text-zinc-500 dark:text-[#828bb8]">
                        {log.failure_reason ? (
                          <span className="line-clamp-2 text-rose-600 dark:text-[#f7768e]" title={log.failure_reason}>
                            {log.failure_reason}
                          </span>
                        ) : (
                          <span className="text-zinc-400 dark:text-[#828bb8]/50">-</span>
                        )}
                      </td>

                      {/* Địa chỉ IP & Thiết bị */}
                      <td className="py-3 px-3">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-800 dark:text-[#7aa2f7]">
                            <span>{log.ip_address || '127.0.0.1'}</span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(log.ip_address)}
                              className="text-zinc-500 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] p-0.5 rounded-sm transition-colors"
                              title={lang === 'en' ? 'Copy IP' : 'Sao chép IP'}
                            >
                              {copiedIp === log.ip_address ? (
                                <Check className="w-3 h-3 text-emerald-600 dark:text-[#9ece6a]" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                          <div>
                            {renderDeviceBadge(log.device_type, log.browser_name, log.os_name)}
                          </div>
                        </div>
                      </td>

                      {/* Thời gian */}
                      <td className="py-3 px-4 text-right text-zinc-500 dark:text-[#828bb8] font-mono text-[11px] whitespace-nowrap">
                        {log.created_at
                          ? new Date(log.created_at).toLocaleString('vi-VN', {
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: false
                            })
                          : '-'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <PaginationControl
          currentPage={page}
          pageSize={pageSize}
          totalItems={total}
          onPageChange={(newPage) => setPage(newPage)}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setPage(1);
          }}
          pageSizeOptions={[10, 20, 50, 100]}
          itemLabel={lang === 'en' ? 'logs' : 'nhật ký'}
          itemLabelEn="logs"
        />
      </div>
    </div>
  );
}
