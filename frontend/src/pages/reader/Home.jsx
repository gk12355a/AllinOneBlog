import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, Mail, ExternalLink, Sparkles, Briefcase, Code, Terminal, CheckCircle2, Lock, LogIn, Pin } from 'lucide-react';
import { GithubIcon } from '../../components/SocialIcons';
import api from '../../services/api';
import { useApp } from '../../contexts/AppContext';
import useSEO from '../../hooks/useSEO';

function WindowDots() {
  return (
    <div className="flex items-center gap-1.5 shrink-0" aria-hidden="true">
      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 dark:bg-[#f7768e]" />
      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 dark:bg-[#e0af68]" />
      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-[#9ece6a]" />
    </div>
  );
}

function SectionHeader({ command, icon: Icon, iconClass = 'text-blue-600 dark:text-[#7aa2f7]', title, right }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-zinc-300 dark:border-[#292e42]">
      <div className="space-y-1">
        <div className="text-xs font-mono font-semibold text-emerald-700 dark:text-[#9ece6a]">
          {command}
        </div>
        <div className="flex items-center gap-2">
          {Icon && <Icon className={`w-5 h-5 ${iconClass}`} />}
          <h2 className="text-xl sm:text-2xl font-bold font-mono text-zinc-900 dark:text-[#c0caf5] tracking-tight">
            {title}
          </h2>
        </div>
      </div>
      {right}
    </div>
  );
}

export default function Home() {
  const { t, user, lang } = useApp();
  const [profile, setProfile] = useState(null);

  useSEO({
    title: profile?.full_name ? `${profile.full_name} — Portfolio & Blog` : 'Trang chủ',
    description: profile?.bio || 'Chia sẻ kiến thức lập trình, DevOps, Kubernetes và các dự án thực tế.',
    image: profile?.avatar_url || '/avatar_default.jpg'
  });
  const [featuredProjects, setFeaturedProjects] = useState([]);
  const [recentPosts, setRecentPosts] = useState([]);
  const [contactForm, setContactForm] = useState({
    name: user?.display_name || user?.username || '',
    email: user?.email || '',
    subject: '',
    category: 'general',
    message: ''
  });
  const [honeypot, setHoneypot] = useState('');
  const [formStartTime, setFormStartTime] = useState(Date.now());
  const [contactStatus, setContactStatus] = useState({ loading: false, success: false, error: '' });

  useEffect(() => {
    setFormStartTime(Date.now());
  }, []);

  // Tự động điền thông tin nếu người dùng đăng nhập
  useEffect(() => {
    if (user) {
      setContactForm(prev => ({
        ...prev,
        name: prev.name || user.display_name || user.username || '',
        email: prev.email || user.email || ''
      }));
    }
  }, [user]);

  useEffect(() => {
    // 1. Lấy thông tin Profile
    api.get('/profile').then(res => setProfile(res.data)).catch(console.error);

    // 2. Lấy Dự án Nổi bật
    api.get('/projects?featured=true').then(res => setFeaturedProjects(res.data)).catch(console.error);

    // 3. Lấy Bài viết Mới nhất
    api.get('/posts?limit=3').then(res => setRecentPosts(res.data.posts)).catch(console.error);
  }, []);

  const handleSendContact = async (e) => {
    e.preventDefault();
    setContactStatus({ loading: true, success: false, error: '' });
    try {
      const fillTimeMs = Date.now() - formStartTime;
      const payload = {
        ...contactForm,
        website_hp: honeypot,
        fill_time_ms: fillTimeMs
      };
      const res = await api.post('/contact', payload);
      setContactStatus({
        loading: false,
        success: true,
        error: ''
      });
      setContactForm({
        name: user?.display_name || user?.username || '',
        email: user?.email || '',
        subject: '',
        category: 'general',
        message: ''
      });
      setHoneypot('');
    } catch (err) {
      // err có thể là object response.data do Axios interceptor reject(error.response?.data || error.message)
      const data = err?.response?.data || err;
      const rawMsg = data?.message || err?.message || '';
      const isRateLimit = err?.response?.status === 429 ||
        data?.error === 'rate_limit_exceeded' ||
        (typeof rawMsg === 'string' && (rawMsg.toLowerCase().includes('rate limit') || rawMsg.toLowerCase().includes('quá nhiều lần')));

      let errorMsg;
      if (isRateLimit) {
        errorMsg = lang === 'en'
          ? (data?.message_en || t('home.rate_limit_error'))
          : (data?.message_vi || t('home.rate_limit_error'));
      } else {
        errorMsg = (typeof rawMsg === 'string' && rawMsg) ? rawMsg : (lang === 'en' ? 'Failed to send message.' : 'Không thể gửi tin nhắn.');
      }

      setContactStatus({
        loading: false,
        success: false,
        error: errorMsg
      });
    }
  };

  return (
    <div className="space-y-16 sm:space-y-20 py-8 sm:py-10 font-mono animate-fade-in">
      {/* 1. HERO SECTION */}
      <section className="terminal-window overflow-hidden">
        <div className="terminal-window-bar px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 min-w-0">
            <WindowDots />
            <span className="text-zinc-600 dark:text-[#828bb8] truncate font-medium">
              ~/README.md — bash
            </span>
          </div>
          {profile?.live_status && (
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-emerald-50 dark:bg-[#1a1b26] border border-emerald-300 dark:border-[#9ece6a]/50 text-emerald-700 dark:text-[#9ece6a] text-[11px] font-semibold shrink-0">
              <span>[● live]</span>
              <span className="hidden md:inline text-zinc-700 dark:text-[#c0caf5] font-normal">
                · {t('home.live_status')}
              </span>
            </div>
          )}
        </div>

        <div className="p-6 sm:p-8 lg:p-10 bg-white dark:bg-[#24283b] flex flex-col-reverse md:flex-row items-start md:items-center justify-between gap-8 lg:gap-12">
          <div className="flex-1 space-y-5 min-w-0">
            {/* Terminal Command Prompt */}
            <div className="flex items-center gap-1.5 text-xs sm:text-sm">
              <span className="text-emerald-700 dark:text-[#9ece6a] font-bold">dtkien5@arch</span>
              <span className="text-zinc-400 dark:text-[#828bb8]">:</span>
              <span className="text-blue-700 dark:text-[#7aa2f7] font-bold">~</span>
              <span className="text-zinc-500 dark:text-[#828bb8]">$</span>
              <span className="text-zinc-900 dark:text-[#c0caf5] font-semibold">whoami</span>
            </div>

            {/* Mobile/Inline Live Status Badge */}
            {profile?.live_status && (
              <div className="inline-flex md:hidden items-center gap-2 px-2.5 py-1 rounded-sm bg-emerald-50 dark:bg-[#1e202f] border border-emerald-300 dark:border-[#9ece6a]/50 text-emerald-700 dark:text-[#9ece6a] text-xs font-semibold">
                <span className="animate-pulse">[● live]</span>
                <span className="text-zinc-700 dark:text-[#c0caf5] font-normal">{t('home.live_status')}</span>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-[#828bb8]">
                <span className="text-zinc-400 dark:text-[#828bb8]">// </span>
                {t('home.greeting')}
              </p>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-zinc-900 dark:text-[#c0caf5] leading-tight">
                <span className="text-blue-700 dark:text-[#7aa2f7]">
                  {profile?.full_name || 'Đỗ Trí Kiên'}
                </span>
                <span className="terminal-cursor ml-2" aria-hidden="true" />
              </h1>
            </div>

            <p className="text-base sm:text-lg font-semibold text-amber-700 dark:text-[#e0af68] border-l-2 border-blue-600 dark:border-[#7aa2f7] pl-3">
              {lang === 'en'
                ? (profile?.headline_en || profile?.headline || t('home.headline') || 'DevOps Engineer | Cloud & Infrastructure Specialist')
                : (profile?.headline || t('home.headline') || 'DevOps Engineer | Cloud & Infrastructure Specialist')}
            </p>

            <p className="text-zinc-600 dark:text-[#828bb8] leading-relaxed max-w-xl text-xs sm:text-sm whitespace-pre-line">
              {lang === 'en'
                ? (profile?.bio_en || profile?.bio || t('home.bio'))
                : (profile?.bio || t('home.bio'))}
            </p>

            {/* Action Buttons */}
            <div className="flex items-center gap-2.5 pt-2 flex-wrap text-xs sm:text-sm">
              <a
                href="#projects"
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-blue-600 dark:bg-[#7aa2f7] hover:bg-blue-700 dark:hover:opacity-90 text-white dark:text-[#1a1b26] font-bold border border-blue-700 dark:border-[#7aa2f7] transition-colors"
              >
                <span>[#projects]</span>
                <span className="font-semibold">{t('home.view_projects')}</span>
              </a>
              <a
                href="#contact"
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-zinc-50 dark:bg-[#1e202f] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-zinc-900 dark:text-[#c0caf5] font-semibold border border-zinc-300 dark:border-[#292e42] transition-colors"
              >
                <span className="text-emerald-700 dark:text-[#9ece6a]">[#contact]</span>
                <span>{t('home.contact_me')}</span>
              </a>
              {profile?.resume_url && (
                <a
                  href={profile.resume_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded bg-white dark:bg-[#1a1b26] hover:border-amber-600 dark:hover:border-[#e0af68] text-zinc-700 dark:text-[#c0caf5] font-semibold border border-zinc-300 dark:border-[#292e42] transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-amber-700 dark:text-[#e0af68]" />
                  <span className="text-amber-700 dark:text-[#e0af68]">[↓ resume.pdf]</span>
                  <span className="hidden sm:inline text-zinc-500 dark:text-[#828bb8] font-normal text-xs">
                    {t('home.download_cv')}
                  </span>
                </a>
              )}
            </div>
          </div>

          {/* Sharp-framed Avatar */}
          <div className="shrink-0">
            <div className="border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] rounded p-1.5">
              <div className="flex items-center justify-between px-1.5 pb-1.5 mb-1.5 border-b border-zinc-300 dark:border-[#292e42] text-[10px] text-zinc-600 dark:text-[#828bb8]">
                <span>avatar.jpg</span>
                <span className="text-emerald-700 dark:text-[#9ece6a]">[verified]</span>
              </div>
              <div className="w-44 h-44 sm:w-56 sm:h-56 rounded-sm overflow-hidden border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26]">
                {!profile ? (
                  <div className="w-full h-full bg-zinc-200 dark:bg-[#1a1b26] animate-pulse" />
                ) : (
                  <img
                    src={profile?.avatar_url || '/Ảnh chân dung.jpg'}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/avatar_default.jpg';
                    }}
                    alt={profile?.full_name || 'Avatar'}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SKILLS SHOWCASE */}
      {profile?.skills?.length > 0 && (
        <section className="space-y-6">
          <SectionHeader
            command="$ cat ~/skills.json"
            icon={Code}
            title={t('home.skills')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {profile.skills.map((group, idx) => (
              <div
                key={idx}
                className="rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] overflow-hidden flex flex-col"
              >
                <div className="px-4 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center justify-between gap-2">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-blue-700 dark:text-[#7aa2f7] truncate">
                    {group.category}
                  </h3>
                  <span className="text-[11px] text-zinc-500 dark:text-[#828bb8] shrink-0">
                    [{group.items?.length || 0}]
                  </span>
                </div>
                <div className="p-4 flex flex-wrap gap-1.5">
                  {group.items?.map((item, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 text-xs font-medium rounded-sm bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-800 dark:text-[#c0caf5]"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. FEATURED PROJECTS */}
      <section id="projects" className="space-y-6 scroll-mt-20">
        <SectionHeader
          command="$ ls -la ~/projects/ --featured"
          icon={Sparkles}
          iconClass="text-amber-600 dark:text-[#e0af68]"
          title={t('home.featured_projects')}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {featuredProjects.map((proj) => (
            <div
              key={proj.id}
              className="group terminal-window overflow-hidden flex flex-col hover:ring-1 hover:ring-blue-600 dark:hover:ring-[#7aa2f7] transition-all"
            >
              <div className="terminal-window-bar px-4 py-2 flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <WindowDots />
                  <span className="text-zinc-600 dark:text-[#828bb8] truncate">
                    ~/projects/{proj.slug || proj.id}
                  </span>
                </div>
                <span className="px-1.5 py-0.5 rounded-sm bg-amber-50 dark:bg-[#1a1b26] border border-amber-300 dark:border-[#e0af68]/50 text-amber-700 dark:text-[#e0af68] font-semibold shrink-0">
                  [featured]
                </span>
              </div>

              {proj.image_url && (
                <Link
                  to={`/projects/${proj.id}`}
                  className="block h-44 overflow-hidden border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1a1b26]"
                >
                  <img
                    src={proj.image_url}
                    alt={proj.title}
                    className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
                  />
                </Link>
              )}

              <div className="p-5 flex-1 flex flex-col justify-between space-y-4 bg-white dark:bg-[#24283b]">
                <div className="space-y-2">
                  <h3 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors">
                    <Link to={`/projects/${proj.id}`} className="hover:underline">
                      {lang === 'en' ? (proj.title_en || proj.title) : proj.title}
                    </Link>
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] line-clamp-3 leading-relaxed">
                    {lang === 'en' ? (proj.description_en || proj.description) : proj.description}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {proj.tech_stack?.map((tech, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 text-xs rounded-sm bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-purple-700 dark:text-[#bb9af7] font-mono"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-dashed border-zinc-300 dark:border-[#292e42]">
                    <div className="flex items-center gap-3">
                      {proj.show_demo && proj.demo_link && (
                        <a
                          href={proj.demo_link}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-[#7aa2f7] hover:underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Live Demo</span>
                        </a>
                      )}
                      {proj.show_github && proj.github_link && (
                        <a
                          href={proj.github_link}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] hover:underline"
                        >
                          <GithubIcon className="w-3.5 h-3.5" />
                          <span>Source Code</span>
                        </a>
                      )}
                    </div>

                    <Link
                      to={`/projects/${proj.id}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-[#7aa2f7] hover:underline"
                    >
                      <span>Chi tiết</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. WORK EXPERIENCE TIMELINE */}
      {profile?.timeline?.length > 0 && (
        <section className="space-y-6">
          <SectionHeader
            command="$ git log --experience"
            icon={Briefcase}
            iconClass="text-purple-700 dark:text-[#bb9af7]"
            title={t('home.experience')}
          />

          <div className="relative pl-6 border-l-2 border-zinc-300 dark:border-[#292e42] space-y-5 ml-2">
            {profile.timeline.map((item, idx) => (
              <div key={idx} className="relative group">
                <span className="absolute -left-[31px] top-4 w-3 h-3 rounded-sm bg-blue-600 dark:bg-[#7aa2f7] ring-4 ring-zinc-50 dark:ring-[#1a1b26]" />
                <div className="p-4 sm:p-5 rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] space-y-1.5">
                  <div className="flex items-center gap-2 text-xs flex-wrap">
                    <span className="text-amber-700 dark:text-[#e0af68] font-bold">
                      commit [{item.year}]
                    </span>
                    <span className="text-zinc-400 dark:text-[#828bb8]">·</span>
                    <span className="text-emerald-700 dark:text-[#9ece6a] text-[11px]">
                      HEAD~{idx}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {item.title}{' '}
                    <span className="font-normal text-zinc-600 dark:text-[#828bb8]">
                      tại {item.company}
                    </span>
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] max-w-2xl leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. RECENT BLOG POSTS */}
      {recentPosts.length > 0 && (
        <section className="space-y-6">
          <SectionHeader
            command="$ ls -la ~/posts/ --limit=3"
            icon={Terminal}
            iconClass="text-emerald-700 dark:text-[#9ece6a]"
            title={t('home.recent_posts')}
            right={
              <Link
                to="/blog"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-xs font-bold text-blue-600 dark:text-[#7aa2f7] transition-colors self-start sm:self-auto"
              >
                <span>{t('home.view_all')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {recentPosts.map((post) => (
              <Link
                key={post.id}
                to={`/blog/${post.slug}`}
                className="group rounded overflow-hidden bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors flex flex-col"
              >
                <div className="px-3.5 py-2 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-emerald-700 dark:text-[#9ece6a]">-rw-r--r--</span>
                    {post.is_pinned && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-amber-50 dark:bg-[#1a1b26] border border-amber-300 dark:border-[#e0af68]/60 text-amber-700 dark:text-[#e0af68] text-[10px] font-bold uppercase shrink-0">
                        <Pin className="w-2.5 h-2.5" />
                        <span>{lang === 'en' ? 'PINNED' : 'Đã ghim'}</span>
                      </span>
                    )}
                  </div>
                  <span className="text-blue-700 dark:text-[#7aa2f7] font-semibold shrink-0">
                    {post.reading_time} {t('blog.reading_time')}
                  </span>
                </div>
                {post.cover_image && (
                  <div className="h-36 overflow-hidden border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1a1b26]">
                    <img
                      src={post.cover_image}
                      alt={lang === 'en' ? (post.title_en || post.title) : post.title}
                      className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
                    />
                  </div>
                )}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5] group-hover:text-blue-600 dark:group-hover:text-[#7aa2f7] transition-colors line-clamp-2">
                      {lang === 'en' ? (post.title_en || post.title) : post.title}
                    </h3>
                    <p className="text-xs text-zinc-600 dark:text-[#828bb8] line-clamp-2 mt-1.5 leading-relaxed">
                      {lang === 'en' ? (post.excerpt_en || post.excerpt) : post.excerpt}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 6. QUICK CONTACT FORM */}
      <section id="contact" className="terminal-window overflow-hidden scroll-mt-20">
        <div className="terminal-window-bar px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3">
            <WindowDots />
            <span className="text-emerald-700 dark:text-[#9ece6a] font-semibold">
              $ mail --to=admin
            </span>
          </div>
          <span className="text-[11px] text-zinc-500 dark:text-[#828bb8]">
            [interactive-stdin]
          </span>
        </div>

        <div className="p-6 sm:p-10 bg-white dark:bg-[#24283b]">
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="text-center space-y-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-[#c0caf5] tracking-tight">
                {t('home.contact_me')}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8]">
                {t('home.contact_subtitle')}
              </p>
            </div>

            {contactStatus.success && (
              <div className="p-3.5 rounded bg-emerald-50 dark:bg-[#1e202f] border border-emerald-400 dark:border-[#9ece6a]/60 text-emerald-800 dark:text-[#9ece6a] text-xs sm:text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t('home.contact_success')}</span>
              </div>
            )}

            {contactStatus.error && (
              <div className="p-3.5 rounded bg-rose-50 dark:bg-[#1e202f] border border-rose-400 dark:border-[#f7768e]/60 text-rose-800 dark:text-[#f7768e] text-xs sm:text-sm">
                {contactStatus.error}
              </div>
            )}

            {!user ? (
              <div className="p-6 sm:p-8 rounded bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-center space-y-4">
                <div className="w-12 h-12 rounded bg-blue-50 dark:bg-[#24283b] border border-blue-300 dark:border-[#7aa2f7]/50 text-blue-600 dark:text-[#7aa2f7] flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="space-y-2 max-w-md mx-auto">
                  <h3 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {t('home.contact_login_required_title')}
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8] leading-relaxed">
                    {t('home.contact_login_required_desc')}
                  </p>
                </div>
                <div className="pt-2">
                  <Link
                    to="/login?redirect=/#contact"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-blue-600 dark:bg-[#7aa2f7] hover:bg-blue-700 dark:hover:opacity-90 text-white dark:text-[#1a1b26] font-bold text-xs sm:text-sm border border-blue-700 dark:border-[#7aa2f7] transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{t('home.contact_login_btn')}</span>
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSendContact} className="space-y-4">
                {/* Honeypot field (ẩn với người thật, bot tự điền sẽ bị bẫy) */}
                <div className="hidden" aria-hidden="true" style={{ display: 'none' }}>
                  <label htmlFor="website_hp">Không điền vào ô này nếu bạn là người thật:</label>
                  <input
                    id="website_hp"
                    type="text"
                    name="website_hp"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] mb-1">
                      {t('home.your_name')} <span className="text-rose-600 dark:text-[#f7768e]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      readOnly
                      autoComplete="name"
                      placeholder="VD: Nguyễn Văn A"
                      value={contactForm.name}
                      className="w-full px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] text-zinc-600 dark:text-[#828bb8] text-sm outline-none cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] mb-1">
                      {t('home.your_email')} <span className="text-rose-600 dark:text-[#f7768e]">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      readOnly
                      autoComplete="email"
                      placeholder="name@example.com"
                      value={contactForm.email}
                      className="w-full px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] text-zinc-600 dark:text-[#828bb8] text-sm outline-none cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] mb-1">
                      {t('home.contact_topic')}
                    </label>
                    <select
                      value={contactForm.category}
                      onChange={(e) => setContactForm({ ...contactForm, category: e.target.value })}
                      className="w-full px-3 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-sm outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] font-medium cursor-pointer"
                    >
                      <option value="general">{t('home.contact_topic_general')}</option>
                      <option value="project">{t('home.contact_topic_project')}</option>
                      <option value="question">{t('home.contact_topic_question')}</option>
                      <option value="feedback">{t('home.contact_topic_feedback')}</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] mb-1">
                      {t('home.contact_subject')}
                    </label>
                    <input
                      type="text"
                      placeholder={t('home.contact_subject_placeholder')}
                      value={contactForm.subject}
                      onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                      className="w-full px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/70 text-sm outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-zinc-700 dark:text-[#c0caf5]">
                      {t('home.message_content')} <span className="text-rose-600 dark:text-[#f7768e]">*</span>
                    </label>
                    <span className="text-[11px] text-zinc-500 dark:text-[#828bb8]">
                      {contactForm.message.length} / 5000 {t('home.contact_chars')}
                    </span>
                  </div>
                  <textarea
                    required
                    rows={4}
                    maxLength={5000}
                    placeholder={t('home.contact_message_placeholder')}
                    value={contactForm.message}
                    onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                    className="w-full px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/70 text-sm outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] resize-none leading-relaxed"
                  ></textarea>
                </div>

                <p className="text-[11px] text-zinc-500 dark:text-[#828bb8] text-center">
                  {t('home.contact_privacy_note')}
                </p>

                <button
                  type="submit"
                  disabled={contactStatus.loading}
                  className="w-full py-2.5 rounded bg-blue-600 dark:bg-[#7aa2f7] hover:bg-blue-700 dark:hover:opacity-90 disabled:opacity-50 text-white dark:text-[#1a1b26] font-bold text-sm border border-blue-700 dark:border-[#7aa2f7] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Mail className="w-4 h-4" />
                  <span>{contactStatus.loading ? t('home.sending') : t('home.send_message')}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
