import React from 'react';
import { Loader2 } from 'lucide-react';

export default function Loading({ text = 'Đang tải...', fullScreen = false }) {
  const content = (
    <div className="flex flex-col items-center justify-center gap-3 p-6 font-mono">
      <Loader2 className="w-7 h-7 text-blue-600 dark:text-[#7aa2f7] animate-spin" />
      {text && <p className="text-xs text-zinc-600 dark:text-[#828bb8] font-medium">$ {text}</p>}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-50/85 dark:bg-[#1a1b26]/85 backdrop-blur-sm">
        {content}
      </div>
    );
  }

  return content;
}
