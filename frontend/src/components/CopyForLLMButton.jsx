import React, { useState } from 'react';
import { Sparkles, Check, Loader2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export default function CopyForLLMButton({ getMarkdown, label, className = '' }) {
  const { lang, showToast } = useApp();
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleCopy = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const text = await getMarkdown();
      if (!text) {
        showToast(lang === 'vi' ? 'Không có nội dung để copy.' : 'Nothing to copy.', 'error');
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showToast(lang === 'vi' ? 'Đã copy định dạng Markdown cho LLM!' : 'Copied for LLM!');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      showToast(err?.message || (lang === 'vi' ? 'Không thể copy vào clipboard.' : 'Copy failed.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={loading}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border font-mono text-xs font-semibold transition-colors disabled:opacity-50 ${
        copied
          ? 'border-emerald-600 dark:border-[#9ece6a] bg-emerald-50 dark:bg-[#9ece6a]/15 text-emerald-700 dark:text-[#9ece6a]'
          : 'border-purple-400 dark:border-[#bb9af7]/60 bg-white dark:bg-[#24283b] hover:bg-purple-50 dark:hover:bg-[#bb9af7]/15 hover:border-purple-600 dark:hover:border-[#bb9af7] text-purple-700 dark:text-[#bb9af7]'
      } ${className}`}
      title={lang === 'vi' ? 'Copy toàn bộ nội dung chuẩn Markdown cho ChatGPT / Claude / Gemini' : 'Copy full Markdown context for LLMs'}
    >
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : copied ? (
        <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-[#9ece6a]" />
      ) : (
        <Sparkles className="w-3.5 h-3.5" />
      )}
      <span>{copied ? (lang === 'vi' ? 'Đã copy!' : 'Copied!') : (label || 'Copy for LLM')}</span>
    </button>
  );
}
