import React, { useState, useEffect } from 'react';
import {
  Cpu,
  Plus,
  Trash2,
  Copy,
  Check,
  KeyRound,
  AlertTriangle,
  Loader2,
  Clock
} from 'lucide-react';
import userService from '../../../services/userService';
import { useApp } from '../../../contexts/AppContext';

export default function McpTokensTab({ userMode = false }) {
  const { lang, showToast } = useApp();
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdToken, setCreatedToken] = useState(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const fetchTokens = async () => {
    setLoading(true);
    try {
      const res = userMode ? await userService.getUserMcpTokens() : await userService.getMcpTokens();
      const data = res?.data || res;
      if (Array.isArray(data)) setTokens(data);
    } catch (err) {
      showToast?.(err.response?.data?.message || (lang === 'en' ? 'Failed to load MCP Tokens' : 'Lỗi tải danh sách MCP Token'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTokens();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const res = userMode
        ? await userService.createUserMcpToken({ name: newName.trim() })
        : await userService.createMcpToken({ name: newName.trim() });
      const data = res?.data || res;
      setCreatedToken(data);
      setNewName('');
      showToast?.(lang === 'vi' ? 'Đã tạo MCP Token mới!' : 'MCP Token created!');
      fetchTokens();
    } catch (err) {
      showToast?.(err.response?.data?.message || err.message || (lang === 'en' ? 'Failed to create token' : 'Lỗi tạo token'), 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (tokenObj) => {
    const msg = lang === 'vi'
      ? `Thu hồi MCP Token "${tokenObj.name}"? AI Client đang dùng token này sẽ mất quyền truy cập ngay lập tức.`
      : `Revoke MCP Token "${tokenObj.name}"?`;
    if (!window.confirm(msg)) return;
    try {
      if (userMode) {
        await userService.deleteUserMcpToken(tokenObj.id);
      } else {
        await userService.deleteMcpToken(tokenObj.id);
      }
      showToast?.(lang === 'vi' ? 'Đã thu hồi token!' : 'Token revoked!');
      fetchTokens();
    } catch (err) {
      showToast?.(err.response?.data?.message || (lang === 'en' ? 'Failed to revoke token' : 'Lỗi thu hồi token'), 'error');
    }
  };

  const mcpEndpoint = (() => {
    const apiBase = import.meta.env.VITE_API_BASE_URL;
    if (apiBase && apiBase.startsWith('http')) {
      return apiBase.replace(/\/api\/?$/, '') + '/mcp';
    }
    return `${window.location.origin}/mcp`;
  })();

  const getConfigSnippet = (tokenValue) => JSON.stringify({
    mcpServers: {
      allinoneblog: {
        url: mcpEndpoint,
        headers: {
          Authorization: `Bearer ${tokenValue}`
        }
      }
    }
  }, null, 2);

  return (
    <div className="space-y-5 font-mono text-zinc-900 dark:text-[#c0caf5]">
      {/* Header */}
      <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
        <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2 uppercase tracking-wider">
            <span className="text-blue-600 dark:text-[#7aa2f7]">$</span>
            <Cpu className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
            <span>{lang === 'vi' ? 'Quản Lý MCP & API Tokens' : 'MCP & API Tokens'}</span>
          </h2>
          <p className="text-[11px] text-zinc-500 dark:text-[#828bb8] mt-1">
            {lang === 'vi'
              ? '// Tạo API Token để kết nối Claude Desktop, Cursor hoặc Antigravity trực tiếp vào blog qua giao thức Model Context Protocol (/mcp).'
              : '// Create API tokens to connect Claude Desktop, Cursor, or Antigravity to your blog via MCP (/mcp).'}
          </p>
        </div>

        {/* Create Form */}
        <form onSubmit={handleCreate} className="p-5 flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={lang === 'vi' ? 'Nhập tên gợi nhớ (vd: Antigravity, Cursor, Claude)...' : 'Token name (e.g. Antigravity, Cursor)...'}
            className="flex-1 px-3 py-2 text-xs rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/60 focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          />
          <button
            type="submit"
            disabled={creating || !newName.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:hover:opacity-90 text-white text-xs font-bold transition-colors disabled:opacity-50 shrink-0"
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{lang === 'vi' ? 'Tạo MCP Token' : 'Generate Token'}</span>
          </button>
        </form>
      </div>

      {/* Newly Created Token Banner (shown once) */}
      {createdToken && (
        <div className="p-5 rounded bg-emerald-50 dark:bg-[#9ece6a]/10 border border-emerald-300 dark:border-[#9ece6a]/40 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-[#9ece6a] font-bold text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-[#e0af68]" />
              <span>
                {lang === 'vi'
                  ? `Token "${createdToken.name}" đã được tạo! Hãy sao chép ngay vì hệ thống chỉ hiển thị 1 lần duy nhất.`
                  : `Token "${createdToken.name}" created! Copy it now — it won't be shown again.`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCreatedToken(null)}
              className="text-xs font-semibold text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] px-2 py-0.5 rounded-sm border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26]"
            >
              {lang === 'en' ? 'Close' : 'Đóng'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <code className="flex-1 px-3 py-2 rounded bg-white dark:bg-[#1a1b26] border border-emerald-300 dark:border-[#9ece6a]/40 font-mono text-xs text-zinc-900 dark:text-[#9ece6a] break-all">
              {createdToken.token}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(createdToken.token);
                setCopiedKey(true);
                setTimeout(() => setCopiedKey(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-700 dark:bg-[#9ece6a] dark:text-[#1a1b26] text-white text-xs font-bold shrink-0 transition-colors"
            >
              {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey ? (lang === 'en' ? 'Copied' : 'Đã copy') : 'Copy Token'}</span>
            </button>
          </div>

          <div className="space-y-1.5 pt-2">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-[#c0caf5]">
              <span>{lang === 'en' ? 'Sample config for mcp_config.json (Antigravity / Cursor / Claude):' : 'Cấu hình mẫu cho mcp_config.json (Antigravity / Cursor / Claude):'}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(getConfigSnippet(createdToken.token));
                  setCopiedJson(true);
                  setTimeout(() => setCopiedJson(false), 2000);
                }}
                className="inline-flex items-center gap-1 text-blue-600 dark:text-[#7aa2f7] hover:underline font-bold"
              >
                {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedJson ? (lang === 'en' ? 'Copied JSON' : 'Đã copy JSON') : 'Copy JSON'}</span>
              </button>
            </div>
            <pre className="p-3 rounded bg-zinc-900 dark:bg-[#1a1b26] border border-zinc-700 dark:border-[#292e42] text-zinc-100 dark:text-[#c0caf5] font-mono text-[11px] overflow-x-auto">
              {getConfigSnippet(createdToken.token)}
            </pre>
          </div>
        </div>
      )}

      {/* Tokens List */}
      <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-zinc-500 dark:text-[#828bb8]">
            $ loading tokens...
          </div>
        ) : tokens.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <KeyRound className="w-9 h-9 text-zinc-400 dark:text-[#828bb8] mx-auto stroke-1" />
            <p className="text-xs text-zinc-500 dark:text-[#828bb8]">
              {lang === 'vi' ? 'Chưa có MCP Token nào. Hãy tạo token đầu tiên ở phía trên!' : 'No MCP tokens yet.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] text-zinc-600 dark:text-[#828bb8] text-[11px] uppercase font-bold tracking-wider">
                  <th className="py-3 px-4">{lang === 'en' ? 'Token Name' : 'Tên Token'}</th>
                  <th className="py-3 px-4">Prefix</th>
                  <th className="py-3 px-4">{lang === 'en' ? 'Created By' : 'Người tạo'}</th>
                  <th className="py-3 px-4">{lang === 'en' ? 'Last Used' : 'Lần dùng gần nhất'}</th>
                  <th className="py-3 px-4 text-right">{lang === 'en' ? 'Actions' : 'Hành động'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-[#292e42]">
                {tokens.map((tk) => (
                  <tr key={tk.id} className="hover:bg-zinc-50 dark:hover:bg-[#1e202f] transition-colors">
                    <td className="py-3 px-4 font-bold text-zinc-900 dark:text-[#c0caf5]">{tk.name}</td>
                    <td className="py-3 px-4 font-mono">
                      <span className="px-1.5 py-0.5 rounded-sm bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-blue-700 dark:text-[#7aa2f7]">
                        {tk.token_prefix}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-purple-700 dark:text-[#bb9af7]">@{tk.created_by}</td>
                    <td className="py-3 px-4 text-zinc-500 dark:text-[#828bb8]">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        {tk.last_used_at ? new Date(tk.last_used_at).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN') : (lang === 'en' ? 'Never used' : 'Chưa sử dụng')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleRevoke(tk)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-rose-700 dark:text-[#f7768e] bg-rose-50 dark:bg-[#f7768e]/10 hover:bg-rose-100 dark:hover:bg-[#f7768e]/20 border border-rose-300 dark:border-[#f7768e]/40 font-bold transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{lang === 'en' ? 'Revoke' : 'Thu hồi'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
