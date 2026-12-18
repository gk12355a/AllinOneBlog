import React, { useEffect, useRef, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { X, Keyboard } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import SpotlightModal from '../components/SpotlightModal';
import BackToTop from '../components/BackToTop';
import { useApp } from '../contexts/AppContext';

export default function ReaderLayout() {
  const { setIsSpotlightOpen, toggleTheme, lang } = useApp();
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const gPressedRef = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    let gTimer;
    const isTypingTarget = (el) => {
      if (!el) return false;
      const tag = el.tagName?.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
    };

    const handleKeyDown = (e) => {
      if (isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '/' && !isHelpOpen) {
        e.preventDefault();
        setIsSpotlightOpen(true);
        return;
      }
      if (e.key === '?') {
        e.preventDefault();
        setIsHelpOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape' && isHelpOpen) {
        e.preventDefault();
        setIsHelpOpen(false);
        return;
      }
      if (e.key.toLowerCase() === 'g') {
        gPressedRef.current = true;
        clearTimeout(gTimer);
        gTimer = setTimeout(() => { gPressedRef.current = false; }, 900);
        return;
      }
      if (gPressedRef.current) {
        const k = e.key.toLowerCase();
        gPressedRef.current = false;
        if (k === 'h') navigate('/');
        else if (k === 'b') navigate('/blog');
        else if (k === 's') navigate('/series');
        else if (k === 'v') navigate('/videos');
        else if (k === 'a') navigate('/album');
        else if (k === 'c') navigate('/certificates');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(gTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isHelpOpen, navigate, setIsSpotlightOpen, toggleTheme]);

  return (
    <div className="terminal-root min-h-screen flex flex-col bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-mono selection:bg-[#7aa2f7] selection:text-[#1a1b26]">
      <Navbar />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6">
        <Outlet />
      </main>
      <Footer onOpenShortcuts={() => setIsHelpOpen(true)} />
      <SpotlightModal />
      <BackToTop />

      {/* Terminal Keyboard Shortcuts Help Modal (?) */}
      {isHelpOpen && (
        <div
          onClick={() => setIsHelpOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#7aa2f7]/60 rounded overflow-hidden text-xs font-mono"
          >
            <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
              <div className="flex items-center gap-2 font-bold text-zinc-900 dark:text-[#7aa2f7]">
                <Keyboard className="w-4 h-4" />
                <span>$ man keybindings</span>
              </div>
              <button
                type="button"
                onClick={() => setIsHelpOpen(false)}
                className="p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-[#c0caf5]"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2 text-zinc-700 dark:text-[#c0caf5]">
              {[
                ['/', lang === 'en' ? 'Open Spotlight search' : 'Mở tìm kiếm nhanh Spotlight'],
                ['Ctrl+K / ⌘K', lang === 'en' ? 'Toggle Spotlight modal' : 'Bật/tắt tìm kiếm nhanh'],
                ['g then h', 'cd ~/ (Home)'],
                ['g then b', 'cd ~/posts/ (Blog)'],
                ['g then s', 'cd ~/series/ (Series)'],
                ['g then v', 'cd ~/videos/ (Videos)'],
                ['g then a', 'cd ~/albums/ (Albums)'],
                ['g then c', 'cd ~/certs/ (Certificates)'],
                ['?', lang === 'en' ? 'Toggle this shortcuts help' : 'Hiện/ẩn bảng phím tắt'],
                ['ESC', lang === 'en' ? 'Close active modal/menu' : 'Đóng cửa sổ đang mở'],
              ].map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between py-1 border-b border-dashed border-zinc-200 dark:border-[#292e42] last:border-0">
                  <kbd className="px-2 py-0.5 bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] rounded text-amber-700 dark:text-[#e0af68] font-bold">
                    {key}
                  </kbd>
                  <span className="text-zinc-600 dark:text-[#828bb8]">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
