import React, { useState } from 'react';
import { Copy, Check, Send } from 'lucide-react';
import { FacebookIcon, TwitterXIcon, LinkedinIcon } from './SocialIcons';
import { useApp } from '../contexts/AppContext';

export function ShareButtons({ title, url = window.location.href, className = "" }) {
  const { t } = useApp();
  const [copied, setCopied] = useState(false);

  const shareUrl = encodeURIComponent(url);
  const shareTitle = encodeURIComponent(title || document.title);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy link:', err);
    }
  };

  const openShare = (shareLink) => {
    window.open(shareLink, '_blank', 'noopener,noreferrer,width=600,height=500');
  };

  return (
    <div className={`flex items-center gap-1.5 flex-wrap font-mono ${className}`}>
      {/* Copy Link Button */}
      <button
        onClick={handleCopy}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-xs font-semibold transition-colors ${
          copied
            ? 'border-emerald-600 dark:border-[#9ece6a] bg-emerald-50 dark:bg-[#9ece6a]/15 text-emerald-700 dark:text-[#9ece6a]'
            : 'border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-zinc-800 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-blue-600 dark:hover:text-[#7aa2f7]'
        }`}
        title={t('share.copy_title')}
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-[#9ece6a]" />
            <span className="font-bold">{t('share.copied')}</span>
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5" />
            <span>{t('share.copy_link')}</span>
          </>
        )}
      </button>

      {/* Facebook */}
      <button
        onClick={() => openShare(`https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`)}
        className="p-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-zinc-700 dark:text-[#828bb8] hover:border-blue-600 hover:text-blue-600 dark:hover:border-[#7aa2f7] dark:hover:text-[#7aa2f7] hover:bg-blue-50 dark:hover:bg-[#1e202f] transition-colors"
        title={t('share.facebook')}
      >
        <FacebookIcon className="w-4 h-4" />
      </button>

      {/* Twitter / X */}
      <button
        onClick={() => openShare(`https://twitter.com/intent/tweet?url=${shareUrl}&text=${shareTitle}`)}
        className="p-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-zinc-700 dark:text-[#828bb8] hover:border-sky-600 hover:text-sky-600 dark:hover:border-[#7aa2f7] dark:hover:text-[#7aa2f7] hover:bg-sky-50 dark:hover:bg-[#1e202f] transition-colors"
        title={t('share.twitter')}
      >
        <TwitterXIcon className="w-4 h-4" />
      </button>

      {/* LinkedIn */}
      <button
        onClick={() => openShare(`https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`)}
        className="p-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-zinc-700 dark:text-[#828bb8] hover:border-blue-700 hover:text-blue-700 dark:hover:border-[#7aa2f7] dark:hover:text-[#7aa2f7] hover:bg-blue-50 dark:hover:bg-[#1e202f] transition-colors"
        title={t('share.linkedin')}
      >
        <LinkedinIcon className="w-4 h-4" />
      </button>

      {/* Telegram */}
      <button
        onClick={() => openShare(`https://t.me/share/url?url=${shareUrl}&text=${shareTitle}`)}
        className="p-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-zinc-700 dark:text-[#828bb8] hover:border-sky-600 hover:text-sky-600 dark:hover:border-[#7aa2f7] dark:hover:text-[#7aa2f7] hover:bg-sky-50 dark:hover:bg-[#1e202f] transition-colors"
        title={t('share.telegram')}
      >
        <Send className="w-4 h-4" />
      </button>
    </div>
  );
}

export default ShareButtons;
