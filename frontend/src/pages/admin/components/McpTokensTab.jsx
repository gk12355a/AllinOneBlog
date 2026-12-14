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
      showToast?.(err.response?.data?.message || 'Lỗi tải danh sách MCP Token', 'error');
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
      showToast?.(err.response?.data?.message || err.message || 'Lỗi tạo token', 'error');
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
      showToast?.(err.response?.data?.message || 'Lỗi thu hồi token', 'error');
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
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="bg-white dark:bg-zinc-900/60 p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <Cpu className="w-5 h-5 text-indigo-600" />
              <span>{lang === 'vi' ? 'Quản Lý MCP & API Tokens' : 'MCP & API Tokens'}</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {lang === 'vi'
                ? 'Tạo API Token để kết nối Claude Desktop, Cursor hoặc Antigravity trực tiếp vào blog qua giao thức Model Context Protocol (/mcp).'
                : 'Create API tokens to connect Claude Desktop, Cursor, or Antigravity to your blog via MCP (/mcp).'}
            </p>
          </div>
        </div>

        {/* Create Form */}
        <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-2.5 pt-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={lang === 'vi' ? 'Nhập tên gợi nhớ (vd: Antigravity, Cursor, Claude)...' : 'Token name (e.g. Antigravity, Cursor)...'}
            className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={creating || !newName.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition disabled:opacity-50 shrink-0"
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>{lang === 'vi' ? 'Tạo MCP Token' : 'Generate Token'}</span>
          </button>
        </form>
      </div>

      {/* Newly Created Token Banner (shown once) */}
      {createdToken && (
        <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {lang === 'vi'
                  ? `Token "${createdToken.name}" đã được tạo! Hãy sao chép ngay vì hệ thống chỉ hiển thị 1 lần duy nhất.`
                  : `Token "${createdToken.name}" created! Copy it now — it won't be shown again.`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCreatedToken(null)}
              className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
            >
              Đóng
            </button>
          </div>

          <div className="flex items-center gap-2">
            <code className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-zinc-950 border border-emerald-200 dark:border-emerald-800 font-mono text-xs text-zinc-900 dark:text-zinc-100 break-all">
              {createdToken.token}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(createdToken.token);
                setCopiedKey(true);
                setTimeout(() => setCopiedKey(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
            >
              {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey ? 'Đã copy' : 'Copy Token'}</span>
            </button>
          </div>

          <div className="space-y-1.5 pt-2">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              <span>Cấu hình mẫu cho mcp_config.json (Antigravity / Cursor / Claude):</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(getConfigSnippet(createdToken.token));
                  setCopiedJson(true);
                  setTimeout(() => setCopiedJson(false), 2000);
                }}
                className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {copiedJson ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedJson ? 'Đã copy JSON' : 'Copy JSON'}</span>
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-zinc-900 text-zinc-100 font-mono text-[11px] overflow-x-auto">
              {getConfigSnippet(createdToken.token)}
            </pre>
          </div>
        </div>
      )}

      {/* Tokens List */}
      <div className="bg-white dark:bg-zinc-900/60 rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-zinc-500">Đang tải danh sách token...</div>
        ) : tokens.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <KeyRound className="w-10 h-10 text-zinc-300 dark:text-zinc-700 mx-auto" />
            <p className="text-xs text-zinc-500">
              {lang === 'vi' ? 'Chưa có MCP Token nào. Hãy tạo token đầu tiên ở phía trên!' : 'No MCP tokens yet.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/80 text-zinc-500 uppercase font-bold">
                  <th className="py-3 px-4">Tên Token</th>
                  <th className="py-3 px-4">Prefix</th>
                  <th className="py-3 px-4">Người tạo</th>
                  <th className="py-3 px-4">Lần dùng gần nhất</th>
                  <th className="py-3 px-4 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {tokens.map((tk) => (
                  <tr key={tk.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                    <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-zinc-100">{tk.name}</td>
                    <td className="py-3 px-4 font-mono text-zinc-500">{tk.token_prefix}</td>
                    <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">@{tk.created_by}</td>
                    <td className="py-3 px-4 text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {tk.last_used_at ? new Date(tk.last_used_at).toLocaleString('vi-VN') : 'Chưa sử dụng'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleRevoke(tk)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-900/50 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Thu hồi</span>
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
