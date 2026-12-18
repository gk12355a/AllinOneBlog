import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export default function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative rounded overflow-hidden my-6 border border-zinc-300 dark:border-[#292e42] bg-[#16161e] text-[#c0caf5] font-mono text-sm">
      {/* Header Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#1e202f] border-b border-[#292e42] text-xs text-[#828bb8]">
        <div className="flex items-center gap-2">
          <span className="text-[#9ece6a]">$</span>
          <span className="font-semibold uppercase tracking-wider text-[#7aa2f7]">{language || 'code'}</span>
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-2 py-0.5 rounded border border-[#292e42] bg-[#1a1b26] hover:border-[#7aa2f7] text-[#c0caf5] transition-colors"
          title="Sao chép mã"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#9ece6a]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? '[copied]' : '[copy]'}</span>
        </button>
      </div>

      {/* Code Area */}
      <pre className="p-4 overflow-x-auto leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}
