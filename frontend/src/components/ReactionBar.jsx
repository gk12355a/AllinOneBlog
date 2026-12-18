import React, { useState } from 'react';
import api from '../services/api';

const reactionConfig = [
  {
    type: 'fire',
    label: 'Tuyệt vời',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="Lửa" className="w-6 h-6 block">
        <path d="M24 4C25 11 33.5 15 35.5 24.5C37.5 34 31.5 43 24 43C16.5 43 10.5 35.5 12.5 26C13.5 21.5 16.5 19 17.5 14.5C19.8 17.5 20.8 19.5 22 21C24.2 17 24.5 11 24 4Z" fill="#FF6A2B" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M24 26C26 29.5 30 31 30 35.5C30 39 27.5 40.5 24 40.5C20.5 40.5 18 39 18 35.5C18 31.5 22 30 24 26Z" fill="#FFD23F" />
      </svg>
    )
  },
  {
    type: 'heart',
    label: 'Yêu thích',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="Tim" className="w-6 h-6 block">
        <path d="M24 41C10.5 31.5 5.5 24.5 5.5 17.5C5.5 11.5 9.8 7.5 15.2 7.5C19.2 7.5 22.2 9.6 24 13C25.8 9.6 28.8 7.5 32.8 7.5C38.2 7.5 42.5 11.5 42.5 17.5C42.5 24.5 37.5 31.5 24 41Z" fill="#F0386B" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    )
  },
  {
    type: 'idea',
    label: 'Bổ ích',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="Ý tưởng" className="w-6 h-6 block">
        <path d="M24 5C16 5 9.8 11.2 9.8 19C9.8 23.8 12.2 27.2 15.2 30C17 31.7 17.7 33.2 17.7 35.5H30.3C30.3 33.2 31 31.7 32.8 30C35.8 27.2 38.2 23.8 38.2 19C38.2 11.2 32 5 24 5Z" fill="#FFD23F" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M20.5 22L22.5 27L24 23.5L25.5 27L27.5 22" fill="none" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M22.5 27V35.5M25.5 27V35.5" fill="none" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <rect x="17.7" y="35.5" width="12.6" height="4.5" rx="1.5" fill="#9AA3B8" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M20.5 40V43.5H27.5V40" fill="#9AA3B8" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    )
  },
  {
    type: 'rocket',
    label: 'Truyền cảm hứng',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-label="Tên lửa" className="w-6 h-6 block">
        <path d="M20.5 34C21 38.5 22.3 41 24 45C25.7 41 27 38.5 27.5 34Z" fill="#FF6A2B" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M17.5 24L9.5 33V38.5L17.5 34Z" fill="#5B5BF0" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M30.5 24L38.5 33V38.5L30.5 34Z" fill="#5B5BF0" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M24 3.5C31.5 9.5 33.5 19 31.5 33H16.5C14.5 19 16.5 9.5 24 3.5Z" fill="#FFFFFF" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M24 3.5C27 5.9 29.2 9.2 30.4 13H17.6C18.8 9.2 21 5.9 24 3.5Z" fill="#F0386B" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx="24" cy="21" r="4.3" fill="#7DD3FC" stroke="#2B2A4C" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    )
  }
];

export default function ReactionBar({ slug, initialReactions }) {
  const [reactions, setReactions] = useState(initialReactions || { fire: 0, heart: 0, idea: 0, rocket: 0 });
  const [activeReaction, setActiveReaction] = useState(() => {
    // Lưu reaction hiện tại của độc giả cho bài viết này (giống Facebook: chỉ chọn 1 biểu cảm tại 1 thời điểm)
    return localStorage.getItem(`reaction_${slug}`) || null;
  });

  const handleReact = async (type) => {
    const isCurrentlyActive = activeReaction === type;
    const previousReaction = activeReaction;

    // 1. Nếu click vào chính reaction đang chọn -> Hủy thả cảm xúc (Toggle OFF)
    if (isCurrentlyActive) {
      setReactions(prev => ({
        ...prev,
        [type]: Math.max(0, (prev[type] || 0) - 1)
      }));
      setActiveReaction(null);
      localStorage.removeItem(`reaction_${slug}`);

      try {
        const res = await api.post(`/posts/${slug}/reactions`, { type, action: 'remove' });
        const resData = res?.data || res;
        if (resData) setReactions(resData);
      } catch (err) {
        console.error(err);
      }
    } 
    // 2. Nếu chuyển sang reaction khác hoặc thả mới lần đầu
    else {
      setReactions(prev => {
        const updated = { ...prev, [type]: (prev[type] || 0) + 1 };
        // Nếu trước đó đã thả một reaction khác thì giảm số lượng của reaction cũ
        if (previousReaction && prev[previousReaction] > 0) {
          updated[previousReaction] = Math.max(0, prev[previousReaction] - 1);
        }
        return updated;
      });
      setActiveReaction(type);
      localStorage.setItem(`reaction_${slug}`, type);

      try {
        // Nếu có reaction cũ, hủy reaction cũ ở server
        if (previousReaction) {
          await api.post(`/posts/${slug}/reactions`, { type: previousReaction, action: 'remove' });
        }
        const res = await api.post(`/posts/${slug}/reactions`, { type, action: 'add' });
        const resData = res?.data || res;
        if (resData) setReactions(resData);
      } catch (err) {
        console.error(err);
      }
    }
  };

  return (
    <div className="flex items-center gap-2 sm:gap-3 py-4 flex-wrap">
      {reactionConfig.map(({ type, icon, label }) => {
        const count = reactions[type] || 0;
        const isSelected = activeReaction === type;

        return (
          <button
            key={type}
            onClick={() => handleReact(type)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium border transition-all hover:scale-105 active:scale-95 ${
              isSelected
                ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-400 dark:border-indigo-600 text-indigo-600 dark:text-indigo-400 shadow-sm ring-2 ring-indigo-500/20'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/80'
            }`}
            title={label}
          >
            <span className="text-base">{icon}</span>
            <span className="font-semibold text-xs">{count}</span>
          </button>
        );
      })}
    </div>
  );
}
