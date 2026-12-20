import React, { Suspense, useEffect, useRef, useState } from 'react';
import { ArrowRight } from '@phosphor-icons/react/ArrowRight';
import { ArrowUpRight } from '@phosphor-icons/react/ArrowUpRight';
import { Coffee } from '@phosphor-icons/react/Coffee';
import { EnvelopeSimple } from '@phosphor-icons/react/EnvelopeSimple';
import { GithubLogo } from '@phosphor-icons/react/GithubLogo';
import { List } from '@phosphor-icons/react/List';
import { MagnifyingGlass } from '@phosphor-icons/react/MagnifyingGlass';
import { Moon } from '@phosphor-icons/react/Moon';
import { NotionLogo } from '@phosphor-icons/react/NotionLogo';
import { Play } from '@phosphor-icons/react/Play';
import { Sparkle } from '@phosphor-icons/react/Sparkle';
import { Sun } from '@phosphor-icons/react/Sun';
import { X } from '@phosphor-icons/react/X';
import { XLogo } from '@phosphor-icons/react/XLogo';
import { YoutubeLogo } from '@phosphor-icons/react/YoutubeLogo';

// The ⌘K palette ships as its own chunk, fetched on first open - it never
// blocks the homepage's first paint.
const SearchPalette = React.lazy(() => import('./components/SearchPalette'));
// Load the decorative perspective trail only after a desktop pointer moves.
const PointerTrail = React.lazy(() => import('./components/PointerTrail'));
import {
  COPY,
  PROJECTS,
  SOCIALS,
  getEmail,
  ASSETS,
  CHANNEL,
  HOME_SPOTLIGHT_ID,
  HOME_PROJECT_ORDER,
  youtubeWatch,
  youtubeThumb,
  Lang,
  LocalizedText,
  Project,
} from './data/site';
import { fetchLatestVideos, parseLatestVideos } from './data/latest-videos';
import videoSnapshot from './data/video-snapshot.json';
import HomeNewsletterPromo from './newsletter/HomeNewsletterPromo';
import VideoResources from './components/VideoResources';
import VideoArchive from './components/VideoArchive';
import { useSiteLanguage } from './newsletter/site-language';

interface HomeProps {
  onNavigate: (path: string) => void;
}

const prefersReduced = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Reveal on scroll ---------- */

const useReveal = (dep?: unknown) => {
  useEffect(() => {
    // Only the not-yet-revealed elements - so a re-run (e.g. after filtering
    // mounts new cards) picks up the newcomers without re-animating the rest.
    const els = Array.from(document.querySelectorAll<HTMLElement>('.reveal:not(.is-visible)'));
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [dep]);
};

/* ---------- CTA wrapper ---------- */

const Magnetic: React.FC<{ children: React.ReactNode; strength?: number; className?: string }> = ({
  children,
  strength = 0.3,
  className,
}) => {
  return (
    <span className={`magnetic ${className ?? ''}`} data-strength={strength}>
      {children}
    </span>
  );
};

/* ---------- Small pieces ---------- */

const statusBadge = (status: Project['status'], t: (txt: LocalizedText) => string) => {
  const map = {
    live: { en: 'Live', zh: '已上线', cls: 'text-accent border-accent/40 bg-accent/10' },
    wip: { en: 'In progress', zh: '开发中', cls: 'text-ember border-ember/40 bg-ember/10' },
    soon: { en: 'Coming soon', zh: '敬请期待', cls: 'text-accent2 border-accent2/40 bg-accent2/10' },
  } as const;
  const s = map[status];
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] tracking-[0.06em] ${s.cls}`}>
      {t({ en: s.en, zh: s.zh })}
    </span>
  );
};

const projectLinkColor = (kind: string) =>
  kind === 'internal' || kind === 'live' ? 'text-accent' : 'text-ink/75';

const responsiveCoverProps = (cover: string, sizes: string) => {
  if (!cover.endsWith('-1200.webp')) return { src: cover, sizes };
  return {
    src: cover,
    srcSet: `${cover.replace('-1200.webp', '-640.webp')} 640w, ${cover} 1200w`,
    sizes,
  };
};

/* ---------- Featured project (large split card) ---------- */

const FeaturedCard: React.FC<{
  project: Project;
  lang: Lang;
  t: (txt: LocalizedText) => string;
  onInternal: (href: string) => void;
}> = ({ project: p, lang, t, onInternal }) => {
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);
  const launchLink = p.links.find((l) => l.kind === 'internal');
  const externalLink = p.links.find((l) => l.kind !== 'internal');
  // Cover click: open the internal route if any, else the external link, else no-op.
  const onCover = () => {
    if (launchLink) onInternal(launchLink.href);
    else if (externalLink) window.open(externalLink.href, '_blank', 'noopener');
  };
  const copyPrompt = () => {
    if (!p.prompt) return;
    navigator.clipboard?.writeText(p.prompt).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }).catch(() => {});
  };
  return (
  <article className="project-card reveal flex flex-col overflow-hidden rounded-[1.25rem] border border-ink/10 bg-surface/60 lg:flex-row">
    {p.cover && (
      <button
        onClick={onCover}
        className="group relative block overflow-hidden lg:w-[55%]"
        aria-label={t(p.title)}
      >
        {imgError ? (
          // Cover not available yet (e.g. asset still being uploaded) - show a
          // tasteful placeholder instead of a broken image.
          <div className="grid h-64 w-full place-items-center bg-gradient-to-br from-surface to-paper sm:h-80 lg:h-full">
            <div className="flex flex-col items-center gap-2 text-ink/35">
              <Sparkle className="h-8 w-8" aria-hidden="true" />
              <span className="font-mono text-[11px] tracking-wide">{t(p.title)}</span>
            </div>
          </div>
        ) : (
          <img
            {...responsiveCoverProps(p.cover, '(min-width: 1024px) 510px, 100vw')}
            alt={t(p.title)}
            loading="lazy"
            decoding="async"
            onError={() => setImgError(true)}
            style={p.coverFocus ? { objectPosition: p.coverFocus } : undefined}
            className={p.id === 'kindle-dashboard'
              ? "h-auto max-h-[640px] w-full object-contain bg-paper p-4 sm:p-6"
              : p.id === 'ai-solutions-library'
                ? "h-64 w-full bg-[#e9f8fa] object-contain sm:h-80 lg:h-full"
              : "h-64 w-full object-cover transition-transform duration-700 group-hover:scale-[1.04] sm:h-80 lg:h-full"}
          />
        )}
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface/35 via-transparent to-transparent lg:bg-gradient-to-r" />
      </button>
    )}

    <div className="flex flex-1 flex-col justify-center p-7 sm:p-9 lg:p-10">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-gold/40 bg-gold/10 px-2.5 py-0.5 font-mono text-[11px] tracking-[0.06em] text-gold">
              {t(COPY.work.signature)}
            </span>
          {statusBadge(p.status, t)}
        </div>
        <span className="font-mono text-xs text-ink/40">{p.year}</span>
      </div>

      <h3 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{t(p.title)}</h3>
      <p className="mt-3 text-sm font-medium text-accent/90">{t(p.tagline)}</p>
      <p className="mt-5 line-clamp-4 max-w-xl text-sm leading-relaxed text-ink/60 sm:line-clamp-none">{t(p.description)}</p>

      {p.prompt && (
        <details className="group/prompt mt-5 rounded-xl border border-ink/10 bg-ink/[0.03] px-4 py-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-mono text-[11px] tracking-wide text-ink/55 [&::-webkit-details-marker]:hidden">
            <span className="inline-flex items-center gap-2">
              <Sparkle className="h-3.5 w-3.5 text-gold" /> {t({ en: 'The prompt', zh: '提示词' })}
            </span>
            <span className="transition-transform group-open/prompt:rotate-180">▾</span>
          </summary>
          <p className="mt-3 whitespace-pre-wrap font-mono text-[12.5px] leading-relaxed text-ink/65">{p.prompt}</p>
          <button
            onClick={copyPrompt}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-paper px-3 py-1 font-mono text-[11px] text-ink/70 transition-colors hover:border-gold/40 hover:text-gold"
          >
            {copied ? t({ en: 'Copied', zh: '已复制' }) : t({ en: 'Copy', zh: '复制' })}
          </button>
        </details>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {p.tags.map((tag) => (
          <span key={tag} className="rounded-md border border-ink/10 bg-ink/5 px-2.5 py-1 font-mono text-[11px] text-ink/55">
            {tag}
          </span>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3">
        {p.links.map((l) => (
          <a
            key={l.href + l.kind}
            href={l.href}
            onClick={(e) => {
              if (l.kind === 'internal') {
                e.preventDefault();
                onInternal(l.href);
              }
            }}
            target={l.kind === 'internal' ? undefined : '_blank'}
            rel={l.kind === 'internal' ? undefined : 'noreferrer'}
            className={`link-underline inline-flex items-center gap-1.5 text-sm font-semibold ${projectLinkColor(l.kind)}`}
          >
            {t(l.label)}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        ))}
      </div>
    </div>
  </article>
  );
};

/* ---------- Compact project tile (grid card with cover thumbnail) ---------- */

const ProjectCard: React.FC<{
  project: Project;
  lang: Lang;
  t: (txt: LocalizedText) => string;
  onInternal: (href: string) => void;
  /** 'lg' renders the editors-pick variant: wider cover, bigger type. */
  size?: 'md' | 'lg';
}> = ({ project: p, lang, t, onInternal, size = 'md' }) => {
  const [imgError, setImgError] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const activePhoto = p.photos?.[photoIndex];
  const lg = size === 'lg';
  const launchLink = p.links.find((l) => l.kind === 'internal');
  const externalLink = p.links.find((l) => l.kind !== 'internal');
  const primary = launchLink ?? externalLink;
  const cardLinks = p.photos || p.id === 'life-quest' ? p.links : primary ? [primary] : [];
  const onCover = () => {
    if (launchLink) onInternal(launchLink.href);
    else if (externalLink) window.open(externalLink.href, '_blank', 'noopener');
  };
  return (
    <article id={p.id} className={`project-card reveal group flex scroll-mt-24 flex-col overflow-hidden rounded-[1.25rem] border border-ink/10 bg-surface/50 transition-all hover:-translate-y-1 hover:border-gold/40 ${lg ? 'project-card--wide' : ''}`}>
      {activePhoto ? (
        <figure>
          <a id={`${p.id}-photo`} href={activePhoto.src} target="_blank" rel="noreferrer" className="block aspect-[16/7] overflow-hidden" aria-label={t({ en: `View full photo: ${activePhoto.label.en}`, zh: `查看完整实拍：${activePhoto.label.zh}` })}>
            <img src={activePhoto.src} alt={t(activePhoto.alt)} width="1280" height="960" loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />
          </a>
          <figcaption className="px-5 pt-4 sm:px-7">
            <div className="flex flex-wrap gap-2" role="group" aria-label={t({ en: 'Device photos', zh: '设备实拍' })}>
              {p.photos!.map((photo, index) => (
                <button key={photo.src} type="button" onClick={() => setPhotoIndex(index)} aria-pressed={photoIndex === index} aria-controls={`${p.id}-photo`} className={`min-h-10 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${photoIndex === index ? 'border-gold/50 bg-gold/10 text-gold' : 'border-ink/15 text-ink/70 hover:border-gold/40'}`}>
                  {t(photo.label)}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink/60">{t({ en: 'Real device photos. Numbers reflect the moment each photo was taken.', zh: '设备实拍，数值为拍摄时画面。' })}</p>
          </figcaption>
        </figure>
      ) : (
      <button onClick={onCover} className={`relative block w-full overflow-hidden ${lg ? 'aspect-[16/9]' : 'aspect-[16/10]'}`} aria-label={t(p.title)}>
        {p.cover && !imgError ? (
          <img
            {...responsiveCoverProps(
              p.cover,
              lg ? '(min-width: 640px) 50vw, 100vw' : '(min-width: 1024px) 33vw, 50vw'
            )}
            alt={t(p.title)}
            loading="lazy"
            decoding="async"
            onError={() => setImgError(true)}
            style={p.coverFocus ? { objectPosition: p.coverFocus } : undefined}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05]" />
        ) : (
          // Cover-less tiles (in-browser tools) get a consistent on-palette
          // header: a large, faded category word so the grid stays even.
          <div className="grid h-full w-full place-items-center bg-gradient-to-br from-surface to-paper">
            <span className="px-4 text-center font-display text-xl font-semibold text-gold/70 sm:text-2xl">{t(p.title)}</span>
          </div>
        )}
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface/35 to-transparent" />
      </button>
      )}
      <div className={`flex flex-1 flex-col ${lg ? 'p-5 sm:p-7' : 'p-4 sm:p-5'}`}>
        <div className="flex items-center justify-between gap-2">
          {statusBadge(p.status, t)}
          <span className="font-mono text-[11px] text-ink/40">{p.year}</span>
        </div>
        <h3 className={`mt-2.5 font-display font-semibold tracking-tight ${lg ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'}`}>{t(p.title)}</h3>
        <p className={`mt-1.5 flex-1 leading-relaxed text-ink/60 ${lg ? 'line-clamp-3 text-sm sm:text-[15px]' : 'line-clamp-2 text-[13px] sm:text-sm'}`}>{t(p.tagline)}</p>
        {p.photos && (
          <details className="mt-3 text-sm text-ink/70">
            <summary className="cursor-pointer font-medium text-ink/85">{t({ en: 'How it runs', zh: '项目说明与运行条件' })}</summary>
            <p className="mt-2 leading-relaxed">{t(p.description)}</p>
          </details>
        )}
        {p.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {p.tags.slice(0, lg ? 4 : 3).map((tag) => (
              <span key={tag} className="hidden rounded-md border border-ink/10 bg-ink/[0.03] px-2 py-0.5 font-mono text-[10.5px] text-ink/55 sm:inline">{tag}</span>
            ))}
          </div>
        )}
        {cardLinks.length > 0 && (
          <div className={cardLinks.length > 1 ? 'mt-4 flex flex-wrap gap-x-5 gap-y-3 pt-1' : 'mt-4 pt-1'}>
            {cardLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => { if (link.kind === 'internal') { e.preventDefault(); onInternal(link.href); } }}
                target={link.kind === 'internal' ? undefined : '_blank'}
                rel={link.kind === 'internal' ? undefined : 'noreferrer'}
                className={`link-underline inline-flex items-center gap-1.5 text-sm font-semibold ${projectLinkColor(link.kind)}`}
              >
                {t(link.label)}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            ))}
          </div>
        )}
      </div>
    </article>
  );
};

/* ---------- Hero portrait ---------- */

const HeroFigure: React.FC<{
  t: (txt: LocalizedText) => string;
  onOpen: () => void;
}> = ({ t, onOpen }) => {
  return (
    <figure className="hero-visual mx-auto w-full max-w-none sm:max-w-[21rem] lg:ml-auto lg:max-w-[26rem]">
      <button
        type="button"
        onClick={onOpen}
        aria-label={t({
          en: `Open ${CHANNEL.name.en} on YouTube`,
          zh: `在 YouTube 打开${CHANNEL.name.zh}`,
        })}
        className="hero-visual__button group relative block aspect-square w-full overflow-hidden rounded-[1.25rem] border border-ink/15 bg-surface p-0 text-left sm:aspect-[4/5]"
      >
        <img
          src={ASSETS.heroPortrait}
          alt={t({
            en: 'Da Lei’s cartoon avatar with a red scarf and grey vest, against blue sky with pixel clouds and stars',
            zh: '蓝天、像素云朵和星星背景下，戴红领巾、穿灰色背心的大雷卡通头像',
          })}
          width="1086"
          height="1448"
          decoding="async"
          fetchPriority="high"
          className="h-full w-full object-cover object-[50%_35%] transition-transform duration-700 group-hover:scale-[1.018] sm:object-center"
        />
        <span className="hero-visual__wash" aria-hidden="true" />
        <span className="hero-visual__action" aria-hidden="true">
          <Play weight="fill" />
        </span>
      </button>

      <figcaption className="mt-4 flex items-center justify-between gap-4 text-sm text-ink/60">
        <span className="font-semibold text-ink">大雷 / Da Lei</span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.08em]">
          <YoutubeLogo className="h-3.5 w-3.5 text-gold" weight="fill" /> {CHANNEL.handle}
        </span>
      </figcaption>
    </figure>
  );
};

/* ---------- About spatial portrait ---------- */

const AboutScene: React.FC<{
  t: (txt: LocalizedText) => string;
}> = ({ t }) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<'all' | 'build' | 'share' | 'move'>('all');
  const modes = COPY.about.sceneModes;
  const activeMode = modes.find((mode) => mode.id === focus) ?? modes[0];

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || prefersReduced()) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    stage.style.setProperty('--about-rx', `${-y * 8}deg`);
    stage.style.setProperty('--about-ry', `${x * 10}deg`);
    stage.style.setProperty('--about-light-x', `${(x + 0.5) * 100}%`);
    stage.style.setProperty('--about-light-y', `${(y + 0.5) * 100}%`);
  };

  const reset = () => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.removeProperty('--about-rx');
    stage.style.removeProperty('--about-ry');
    stage.style.removeProperty('--about-light-x');
    stage.style.removeProperty('--about-light-y');
  };

  return (
    <div
      ref={stageRef}
      className="about-stage reveal"
      data-focus={focus}
      onPointerMove={onPointerMove}
      onPointerLeave={reset}
      role="group"
      aria-label={t({
        en: 'A clay diorama of Da Lei building with AI, sharing videos, and running',
        zh: '大雷使用 AI 构建、分享视频和跑步的粘土微缩场景',
      })}
    >
      <div className="about-stage__scene">
        <figure className="about-stage__diorama">
          <div className="about-stage__image">
            <img
              src="/about-clay-1200.webp"
              srcSet="/about-clay-640.webp 640w, /about-clay-1200.webp 1200w"
              sizes="(min-width: 1024px) 390px, (min-width: 768px) 70vw, 88vw"
              alt={t({
                en: 'Handmade clay studio scene with Da Lei at a laptop, AI particles, a camera, a microphone, and running shoes',
                zh: '大雷坐在电脑前的手工粘土工作室，周围有 AI 粒子、摄像机、麦克风和跑鞋',
              })}
              loading="lazy"
              decoding="async"
            />
          </div>
        </figure>
      </div>

      <div className="about-story">
        <div
          className="about-story__controls"
          role="group"
          aria-label={t({ en: 'Explore Da Lei’s creative practice', zh: '探索大雷的创作方式' })}
        >
          {modes.map((mode) => (
            <button
              key={mode.id}
              type="button"
              aria-pressed={focus === mode.id}
              onClick={() => setFocus(mode.id as typeof focus)}
              className="about-story__button"
            >
              {t(mode.label)}
            </button>
          ))}
        </div>
        <div className="about-story__panel" aria-live="polite">
          <h3 className="font-display text-xl font-semibold tracking-tight">
            {t(activeMode.heading)}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-ink/65">{t(activeMode.text)}</p>
        </div>
      </div>
    </div>
  );
};

/* ---------- Main ---------- */

const Home: React.FC<HomeProps> = ({ onNavigate }) => {
  const { lang, setLang, t } = useSiteLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState('home');
  const [searchOpen, setSearchOpen] = useState(false);
  const [workFilter, setWorkFilter] = useState<'all' | 'ai' | 'creative' | 'tool'>('all');
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [pointerReady, setPointerReady] = useState(false);
  // Theme is resolved pre-paint by the index.html boot script; this just mirrors it.
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  );
  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      try { window.localStorage.setItem('dalei-theme', next); } catch { /* private mode */ }
      return next;
    });
  };
  const navSentinelRef = useRef<HTMLDivElement>(null);
  const [videos, setVideos] = useState(() => parseLatestVideos(videoSnapshot));
  const [videoStatus, setVideoStatus] = useState<'loading' | 'live' | 'cached'>('loading');

  useReveal(`${workFilter}-${showAllProjects}-${videos.map(v => v.id).join(',')}`);

  // Public feed + a current bundled snapshot. Refresh open tabs without making
  // a visitor wait for GitHub, and never regress to an older edge-cache copy.
  useEffect(() => {
    let disposed = false;
    let pending = false;
    let lastAttempt = 0;
    let controller: AbortController | undefined;
    const refresh = async () => {
      if (pending || document.hidden || Date.now() - lastAttempt < 5 * 60_000) return;
      pending = true;
      lastAttempt = Date.now();
      controller = new AbortController();
      const timeout = window.setTimeout(() => controller?.abort(), 8_000);
      try {
        const latest = await fetchLatestVideos(controller.signal);
        if (!disposed) {
          const newest = Date.parse(latest[0].publishedAt ?? latest[0].date);
          const bundled = Date.parse(videoSnapshot.videos[0].publishedAt);
          setVideos(current => newest >= Date.parse(current[0].publishedAt ?? current[0].date) ? latest : current);
          setVideoStatus(newest >= bundled ? 'live' : 'cached');
        }
      } catch {
        if (!disposed) setVideoStatus('cached');
      } finally {
        window.clearTimeout(timeout);
        pending = false;
      }
    };
    void refresh();
    const interval = window.setInterval(refresh, 5 * 60_000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('online', refresh);
    return () => {
      disposed = true;
      controller?.abort();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refresh);
    };
  }, []);

  // Keep the interaction out of first paint and respect live device preferences.
  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)');
    const revealTrail = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !media.matches) return;
      setPointerReady(true);
      window.removeEventListener('pointermove', revealTrail);
    };
    const sync = () => {
      window.removeEventListener('pointermove', revealTrail);
      if (media.matches) window.addEventListener('pointermove', revealTrail, { passive: true });
      else setPointerReady(false);
    };
    sync();
    media.addEventListener('change', sync);
    return () => {
      media.removeEventListener('change', sync);
      window.removeEventListener('pointermove', revealTrail);
    };
  }, []);

  // Scroll-spy without a per-frame scroll handler.
  useEffect(() => {
    const sections = ['home', 'work', 'videos', 'about', 'now', 'connect']
      .map((id) => document.getElementById(id))
      .filter((section): section is HTMLElement => Boolean(section));
    if (!sections.length || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActive(visible.target.id);
      },
      { rootMargin: '-24% 0px -62% 0px', threshold: [0, 0.1, 0.5] }
    );
    sections.forEach((section) => io.observe(section));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const sentinel = navSentinelRef.current;
    if (!sentinel || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting));
    io.observe(sentinel);
    return () => io.disconnect();
  }, []);

  // Global search hotkeys: ⌘K / Ctrl+K anywhere, or `/` outside form fields.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const el = e.target as HTMLElement | null;
        const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
        if (!typing) {
          e.preventDefault();
          setSearchOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navItems = [
    { id: 'home', label: COPY.nav.home },
    { id: 'work', label: COPY.nav.work },
    { id: 'videos', label: COPY.nav.videos },
    { id: 'about', label: COPY.nav.about },
    { id: 'now', label: COPY.nav.now },
    { id: 'connect', label: COPY.nav.connect },
  ];

  const goTo = (id: string) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Curate the first visit by usefulness. Category filters include every match.
  const signature = workFilter === 'all' ? PROJECTS.find((p) => p.id === HOME_SPOTLIGHT_ID) : undefined;
  const priority = (id: string) => {
    const index = HOME_PROJECT_ORDER.indexOf(id);
    return index < 0 ? HOME_PROJECT_ORDER.length : index;
  };
  const allTiles = PROJECTS.filter((p) => p.id !== signature?.id)
    .sort((a, b) => priority(a.id) - priority(b.id));
  const tiles = workFilter === 'all' ? allTiles : allTiles.filter((p) => p.category === workFilter);
  const visibleTiles = showAllProjects ? tiles : tiles.slice(0, 7);

  // The project anchor is created by React after the browser's initial hash jump.
  useEffect(() => {
    if (window.location.hash === '#pixforce-codex-dashboard') {
      document.getElementById('pixforce-codex-dashboard')?.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  }, []);

  // Filter chips for the Work grid - counts come from the unfiltered set.
  const workFilters: { key: typeof workFilter; label: LocalizedText; count: number }[] = [
    { key: 'all', label: COPY.work.filterAll, count: PROJECTS.length },
    { key: 'ai', label: COPY.work.filterAi, count: PROJECTS.filter((p) => p.category === 'ai').length },
    { key: 'creative', label: COPY.work.filterCreative, count: PROJECTS.filter((p) => p.category === 'creative').length },
    { key: 'tool', label: COPY.work.filterTool, count: PROJECTS.filter((p) => p.category === 'tool').length },
  ];

  return (
    <div className="home-root font-sans">
      {/* Skip link - keyboard/screen-reader users jump straight to content (a11y) */}
      <a
        href="#main-content"
        className="sr-only z-[80] rounded-full border border-ink/15 bg-paper px-4 py-2 font-mono text-xs text-ink shadow-lg focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        {t({ en: 'Skip to content', zh: '跳到主要内容' })}
      </a>
      <div ref={navSentinelRef} className="pointer-events-none absolute left-0 top-6 h-px w-px" aria-hidden="true" />
      {searchOpen && (
        <Suspense fallback={null}>
          <SearchPalette
            open={searchOpen}
            onClose={() => setSearchOpen(false)}
            t={t}
            videos={videos}
            onNavigate={onNavigate}
            goToSection={goTo}
            toggleTheme={toggleTheme}
          />
        </Suspense>
      )}
      {pointerReady && !searchOpen && !menuOpen && (
        <Suspense fallback={null}>
          <PointerTrail />
        </Suspense>
      )}
      <div className="bg-aurora" />
      <div className="bg-vignette" />
      <div className="bg-grain" />

      {/* Nav */}
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled ? 'border-b border-ink/10 bg-paper/80 backdrop-blur-xl' : 'border-b border-transparent'
        }`}
      >
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <button
            onClick={() => goTo('home')}
            className="group flex items-center gap-2.5 font-display text-base font-semibold tracking-tight"
          >
            <span className="grid h-7 w-7 place-items-center rounded-md border border-ink/15 bg-ink/5 font-mono text-xs text-gold transition-colors group-hover:border-gold/50">
              大
            </span>
            <span className="hidden sm:inline">Da&nbsp;Lei</span>
          </button>

          <div className="hidden items-center gap-8 md:flex">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => goTo(item.id)}
                aria-current={active === item.id ? 'page' : undefined}
                className={`link-underline text-sm transition-colors hover:text-ink ${active === item.id ? 'text-ink' : 'text-ink/55'}`}
              >
                {t(item.label)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSearchOpen(true)}
              aria-label={t({ en: 'Search (Ctrl+K)', zh: '搜索（Ctrl+K）' })}
              className="group hidden h-8 items-center gap-2 rounded-full border border-ink/15 bg-ink/5 px-2.5 text-ink/60 transition-colors hover:border-gold/50 hover:text-ink sm:flex"
            >
              <MagnifyingGlass className="h-[15px] w-[15px]" />
              <kbd aria-hidden="true" className="hidden rounded border border-ink/15 bg-paper/60 px-1 font-mono text-[10px] text-ink/45 transition-colors group-hover:text-gold lg:inline">⌘K</kbd>
            </button>
            <button
              onClick={toggleTheme}
              aria-label={theme === 'light' ? '切换到深色模式 / Switch to dark mode' : '切换到浅色模式 / Switch to light mode'}
              className="hidden h-8 w-8 place-items-center rounded-full border border-ink/15 bg-ink/5 text-sm text-ink/70 transition-colors hover:border-gold/50 hover:text-ink sm:grid"
            >
              {theme === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
            </button>
            <div className="inline-flex items-center rounded-full border border-ink/15 bg-ink/5 p-0.5 font-mono text-xs" role="group" aria-label="Language">
              {([['en', 'EN'], ['zh', '简'], ['zhHant', '繁']] as [Lang, string][]).map(([code, label]) => (
                <button
                  key={code}
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={`min-h-10 min-w-11 rounded-full px-2.5 py-1 transition-colors md:min-h-0 md:min-w-0 ${
                    lang === code ? 'bg-accent text-paper' : 'text-ink/60 hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <a
              href={SOCIALS.youtube}
              target="_blank"
              rel="noreferrer"
              className="btn-sheen hidden h-8 items-center gap-1.5 rounded-full bg-gold px-3.5 text-xs font-semibold text-paper transition-transform hover:scale-[1.03] xl:inline-flex"
            >
              <YoutubeLogo className="h-3.5 w-3.5" weight="fill" />
              {t({ en: 'Watch', zh: '看频道' })}
            </a>
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="grid h-11 w-11 place-items-center rounded-full border border-ink/15 bg-ink/5 text-ink/80 md:hidden"
              aria-label={t({ en: 'Menu', zh: '菜单' })}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
            >
              {menuOpen ? <X aria-hidden="true" /> : <List aria-hidden="true" />}
            </button>
          </div>
        </nav>

        {menuOpen && (
          <div
            id="mobile-nav"
            className="menu-in border-t border-ink/10 bg-paper px-5 pb-5 pt-2 shadow-[0_26px_44px_-26px_rgba(28,26,23,0.55)] md:hidden"
          >
            <div className="flex gap-2 border-b border-ink/10 py-3 sm:hidden">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setSearchOpen(true);
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-ink/15 bg-ink/5 px-4 py-2 text-sm text-ink/75"
              >
                <MagnifyingGlass className="h-4 w-4" />
                {t({ en: 'Search', zh: '搜索' })}
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-ink/15 bg-ink/5 px-4 py-2 text-sm text-ink/75"
              >
                {theme === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
                {t({ en: 'Theme', zh: '主题' })}
              </button>
            </div>
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => goTo(item.id)}
                aria-current={active === item.id ? 'page' : undefined}
                className={`flex w-full items-center gap-3 border-b border-ink/5 py-3 text-left transition-colors last:border-b-0 ${
                  active === item.id ? 'text-ink' : 'text-ink/70 hover:text-ink'
                }`}
              >
                {t(item.label)}
              </button>
            ))}
          </div>
        )}
      </header>

      <main id="main-content" className="mx-auto max-w-7xl px-5 sm:px-8">
        {/* Hero */}
        <div id="home">
        <section id="creator-intro" className="home-hero relative grid min-h-[100dvh] items-center gap-8 pb-8 pt-24 sm:gap-12 sm:pb-16 lg:grid-cols-[minmax(0,1.08fr)_minmax(22rem,0.92fr)] lg:gap-20">
          <div className="flex max-w-3xl flex-col">
            <p className="hero-in font-mono text-xs font-medium tracking-[0.05em] text-gold" style={{ animationDelay: '0.08s' }}>{t(CHANNEL.name)} <span className="ml-2 tracking-normal">{CHANNEL.handle}</span></p>

            <h1 className="hero-in mt-5 font-display text-[2.75rem] font-semibold leading-[0.98] tracking-[-0.05em] sm:text-[3.55rem] lg:text-[3.7rem] xl:text-[4.15rem]" style={{ animationDelay: '0.18s' }}>
              <span className="block">{t(COPY.hero.titleLine1)}</span>
              <span className="mt-2 block text-gold">{t(COPY.hero.titleLine2)}</span>
            </h1>

            <p className="hero-in mt-7 max-w-xl text-base leading-relaxed text-ink/65 sm:text-lg" style={{ animationDelay: '0.3s' }}>
              {t(COPY.hero.intro)}
            </p>

            <HomeNewsletterPromo onNavigate={onNavigate} />

            <a
              href={SOCIALS.notion}
              target="_blank"
              rel="noreferrer"
              className="hero-in group mt-4 flex min-h-16 w-full max-w-[440px] items-center gap-3 rounded-2xl border border-accent/35 bg-surface/80 px-4 py-3 text-left shadow-sm transition-colors hover:border-accent/60 hover:bg-accent/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
              style={{ animationDelay: '0.38s' }}
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
                <NotionLogo className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink">
                  {t({ en: 'AI Solutions Library', zh: '大雷 AI 方案库' })}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-ink/55">
                  {t({ en: 'Free to browse. Filter by role, use case and maturity.', zh: '免费浏览，按岗位、场景与成熟度筛选。' })}
                </span>
              </span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-accent/60 transition-colors group-hover:text-accent" aria-hidden="true" />
            </a>

            <div className="hero-in mt-4 grid max-w-[440px] grid-cols-2 items-center gap-2 sm:mt-5 sm:flex sm:flex-wrap sm:gap-x-6 sm:gap-y-3" style={{ animationDelay: '0.46s' }}>
              <Magnetic strength={0.4}>
                <button
                  onClick={() => goTo('work')}
                  className="link-underline group inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink/85 transition-colors hover:text-ink max-sm:w-full max-sm:justify-center max-sm:rounded-xl max-sm:border max-sm:border-gold/30 max-sm:bg-gold/5 max-sm:text-gold"
                >
                  {t(COPY.hero.ctaWork)}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              </Magnetic>
              <Magnetic strength={0.4}>
                <button
                  onClick={() => goTo('videos')}
                  className="link-underline inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink/85 transition-colors hover:text-ink max-sm:w-full max-sm:justify-center max-sm:rounded-xl max-sm:border max-sm:border-gold/30 max-sm:bg-gold/5 max-sm:text-gold"
                >
                  <YoutubeLogo className="h-4 w-4" weight="fill" />
                  {t(COPY.hero.ctaVideo)}
                </button>
              </Magnetic>
            </div>
          </div>

          <div>
            <HeroFigure t={t} onOpen={() => window.open(SOCIALS.youtube, '_blank', 'noopener')} />
          </div>

        </section>
        </div>

        {/* Work */}
        <section id="work" className="relative scroll-mt-24 py-20">
          <div className="reveal mb-12 max-w-xl">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-gold">{t(COPY.work.label)}</p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">{t(COPY.work.heading)}</h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-ink/55">{t(COPY.work.sub)}</p>
              <a href="https://heydalei.com/?utm_source=dailycosmos.net&amp;utm_medium=referral&amp;utm_campaign=practice#practice" rel="nofollow" className="mt-2 inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-accent hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
                {t({ zh: '去 HeyDalei 试一张实战卡，分清事实和猜测（试用版）', en: 'Try a HeyDalei exercise on facts and assumptions (beta)' })}
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="flex flex-col gap-8">
            {signature && (
              <FeaturedCard key={signature.id} project={signature} lang={lang} t={t} onInternal={onNavigate} />
            )}

            <div className="reveal flex flex-col gap-4 border-t border-ink/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="font-mono text-xs font-medium tracking-[0.08em] text-gold">{t({ en: 'Browse by what you need', zh: '按你想做的事找' })}</h3>
              {/* Category filter - scan by interest instead of one long scroll */}
              <div className="flex flex-wrap gap-2" role="group" aria-label={t({ en: 'Filter projects', zh: '筛选项目' })}>
                {workFilters.map((f) => (
                  <button
                    key={f.key}
                    onClick={() => {
                      setWorkFilter(f.key);
                      setShowAllProjects(false);
                    }}
                    aria-pressed={workFilter === f.key}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[11px] transition-colors ${
                      workFilter === f.key
                        ? 'border-ink bg-ink text-paper'
                        : 'border-ink/15 text-ink/60 hover:border-ink/40 hover:text-ink'
                    }`}
                  >
                    {t(f.label)}
                    <span className={workFilter === f.key ? 'text-paper/55' : 'text-ink/35'}>{f.count}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="project-wall">
              {visibleTiles.map((p, i) => (
                <ProjectCard
                  key={p.id}
                  project={p}
                  lang={lang}
                  t={t}
                  onInternal={onNavigate}
                  size={i === 0 || i === 6 ? 'lg' : 'md'}
                />
              ))}
            </div>
            {tiles.length > 7 && (
              <div className="reveal flex justify-center border-t border-ink/10 pt-7">
                <button
                  type="button"
                  onClick={() => setShowAllProjects((value) => !value)}
                  aria-expanded={showAllProjects}
                  className="inline-flex items-center gap-2 rounded-full border border-ink/20 bg-ink/5 px-5 py-2.5 text-sm font-semibold text-ink/75 transition-colors hover:border-gold/50 hover:text-ink"
                >
                  {showAllProjects
                    ? t({ en: 'Back to the short list', zh: '收起完整目录' })
                    : t({ en: `Show all ${tiles.length + (signature ? 1 : 0)} projects`, zh: `查看全部 ${tiles.length + (signature ? 1 : 0)} 个项目` })}
                  <span aria-hidden="true">{showAllProjects ? '↑' : '↓'}</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Videos */}
        <section id="videos" className="relative scroll-mt-24 py-20">
          <div className="reveal mb-12 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs font-medium tracking-[0.08em] text-gold">{t(COPY.videos.label)}</p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">{t(COPY.videos.heading)}</h2>
              <p className="mt-3 max-w-md text-sm text-ink/55">{t(COPY.videos.sub)}</p>
              <p className="mt-2 text-xs text-ink/55" role="status">
                {t(videoStatus === 'live'
                  ? { en: 'Synced from the channel · Dates in Beijing time', zh: '已同步频道节目 · 日期按北京时间' }
                  : videoStatus === 'cached'
                    ? { en: 'Showing saved videos. Check YouTube for the latest.', zh: '暂时显示已保存的节目，最新内容可去 YouTube 查看。' }
                    : { en: 'Checking for new episodes…', zh: '正在检查新节目…' })}
              </p>
            </div>
            <a
              href={SOCIALS.youtube}
              target="_blank"
              rel="noreferrer"
              className="link-underline inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-accent"
            >
              {t(COPY.videos.all)}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Latest episode - a full-width split feature, magazine-style; the
              rest stay in the compact grid below. */}
          {videos[0] && (
            <article className="video-feature"><a
              href={youtubeWatch(videos[0].id)}
              target="_blank"
              rel="noreferrer"
              className="video-card reveal group mb-6 flex flex-col overflow-hidden rounded-2xl border border-ink/10 bg-surface/50 backdrop-blur-sm transition-all hover:-translate-y-1 hover:border-gold/40 lg:flex-row"
            >
              <div className="relative aspect-video overflow-hidden bg-surface lg:w-[58%] lg:shrink-0">
                <img
                  src={youtubeThumb(videos[0].id)}
                  alt={t(videos[0].title)}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                />
                <span className="absolute bottom-3 right-3 rounded bg-black/75 px-2 py-0.5 font-mono text-xs text-white">
                  {videos[0].duration}
                </span>
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid h-14 w-14 scale-90 place-items-center rounded-full bg-paper/90 text-ink opacity-0 shadow-lg transition-all duration-300 group-hover:scale-100 group-hover:opacity-100">
                    <Play className="ml-0.5 h-6 w-6" weight="fill" />
                  </span>
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-center p-6 sm:p-8 lg:p-9">
                <p className="flex items-center gap-2.5 font-mono text-[11px] tracking-wide text-ink/45">
                  <span className="rounded-full bg-gold px-2 py-0.5 font-semibold text-paper">{t(videoStatus === 'live' ? COPY.videos.new : { en: 'Recent episode', zh: '近期节目' })}</span>
                  {videos[0].date}
                </p>
                <h3 className="mt-3.5 font-display text-2xl font-semibold leading-snug tracking-tight text-ink/90 transition-colors group-hover:text-ink sm:text-3xl">
                  {t(videos[0].title)}
                </h3>
                <span className="link-underline mt-6 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-accent">
                  {t({ en: 'Watch on YouTube', zh: '在 YouTube 观看' })}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </a><VideoResources video={videos[0]} t={t}/></article>
          )}

          <div className="video-rail -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 sm:-mx-8 sm:px-8">
            {videos.slice(1).map((v, i) => (
              <article
                key={v.id}
                className="video-card reveal flex w-[82vw] max-w-[23rem] shrink-0 snap-start flex-col sm:w-[21rem]"
                style={{ transitionDelay: `${Math.min(i, 4) * 60}ms` }}
              ><a
                href={youtubeWatch(v.id)}
                target="_blank"
                rel="noreferrer"
                className="group flex flex-col"
              >
                <div className="relative aspect-video overflow-hidden rounded-xl border border-ink/10 bg-surface">
                  <img
                    src={youtubeThumb(v.id)}
                    alt={t(v.title)}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                  />
                  <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[11px] text-white">
                    {v.duration}
                  </span>
                  <span className="absolute inset-0 grid place-items-center">
                    <span className="grid h-12 w-12 scale-90 place-items-center rounded-full bg-paper/90 text-ink opacity-0 shadow-lg transition-all duration-300 group-hover:scale-100 group-hover:opacity-100">
                      <Play className="ml-0.5 h-5 w-5" weight="fill" />
                    </span>
                  </span>
                </div>
                <h3 className="mt-3 line-clamp-2 text-sm font-semibold leading-snug text-ink/90 transition-colors group-hover:text-ink">
                  {t(v.title)}
                </h3>
                <p className="mt-1.5 font-mono text-[11px] tracking-wide text-ink/40">
                  {v.date} · {v.duration}
                </p>
              </a><VideoResources video={v} t={t}/></article>
            ))}
          </div>

          <VideoArchive videos={videos} t={t}/>

          {/* Membership CTA */}
          <div className="reveal mt-10 flex flex-col items-start justify-between gap-5 overflow-hidden rounded-2xl border border-gold/30 bg-gold/[0.06] p-7 sm:flex-row sm:items-center sm:p-8">
            <div className="flex items-start gap-4">
              <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-gold/40 bg-gold/10 text-gold">
                <Sparkle className="h-5 w-5" weight="fill" />
              </span>
              <div>
                <p className="font-mono text-xs font-medium tracking-[0.08em] text-gold">{t(COPY.membership.label)}</p>
                <h3 className="mt-1.5 font-display text-2xl font-semibold tracking-tight">{t(COPY.membership.heading)}</h3>
                <p className="mt-1 max-w-md text-sm leading-relaxed text-ink/60">{t(COPY.membership.sub)}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 sm:justify-end">
              <Magnetic strength={0.35}>
                <a
                  href={SOCIALS.coffee}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-sheen inline-flex shrink-0 items-center gap-2 rounded-full bg-gold px-5 py-3 text-sm font-semibold text-paper transition-transform hover:scale-[1.03]"
                >
                  <Coffee className="h-4 w-4" weight="fill" />
                  {t(COPY.membership.coffeeCta)}
                </a>
              </Magnetic>
              <Magnetic strength={0.35}>
                <a
                  href={SOCIALS.membership}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-2 rounded-full border border-ink/20 bg-paper px-5 py-3 text-sm font-semibold text-ink transition-all hover:scale-[1.03] hover:border-red-500/60 hover:text-red-600"
                >
                  <YoutubeLogo className="h-4 w-4" weight="fill" />
                  {t(COPY.membership.memberCta)}
                </a>
              </Magnetic>
            </div>
          </div>
        </section>

        {/* About - editorial copy paired with a lightweight CSS 3D portrait. */}
        <section id="about" className="relative scroll-mt-24 py-24 sm:py-28">
          <div className="grid items-center gap-14 lg:grid-cols-12 lg:gap-10">
            <div className="reveal lg:col-span-7">
              <p className="font-mono text-xs font-medium tracking-[0.08em] text-gold">{t(COPY.about.label)}</p>
              <h2 className="mt-5 font-display text-[2.6rem] font-semibold leading-[1.06] tracking-[-0.01em] sm:text-6xl lg:text-[3.75rem]">
                <span className="block">{t(COPY.about.statementA)}</span>
                <span className="block pb-1 italic leading-[1.1] text-gradient">{t(COPY.about.statementB)}</span>
              </h2>
              <p className="mt-8 max-w-2xl text-base leading-relaxed text-ink/70 sm:text-lg">
                {t(COPY.about.body)}
              </p>
            </div>

            <div className="lg:col-span-5">
              <AboutScene t={t} />
            </div>
          </div>

          <div className="reveal mt-12 flex flex-wrap gap-x-8 gap-y-4 border-t border-ink/10 pt-6">
            <a href={SOCIALS.github} target="_blank" rel="noreferrer" className="link-underline inline-flex items-center gap-2 text-sm font-semibold text-gold">
              {t({ en: 'Explore my GitHub', zh: '到 GitHub 看代码' })}<ArrowUpRight className="h-4 w-4" />
            </a>
            <a href={SOCIALS.resources} target="_blank" rel="noreferrer" className="link-underline inline-flex items-center gap-2 text-sm font-semibold text-gold">
              {t({ en: 'Get the video notes & links', zh: '找视频配套资料' })}<ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </section>

        {/* Now */}
        <section id="now" className="relative scroll-mt-24 py-20">
          <div className="reveal rounded-3xl border border-ink/10 bg-surface/40 p-8 backdrop-blur-sm sm:p-12">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.2em] text-gold">
                <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-gold" />
                {t(COPY.now.label)}
              </p>
              <span className="font-mono text-[11px] text-ink/40">{t(COPY.now.updated)}</span>
            </div>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">{t(COPY.now.heading)}</h2>
            {/* Timeline rail - the top item is "live" (pulsing); older ones quiet */}
            <ul className="mt-8 flex flex-col">
              {COPY.now.items.map((item, i) => (
                <li key={i} className="relative flex gap-5 pb-7 last:pb-0">
                  {i < COPY.now.items.length - 1 && (
                    <span className="absolute left-[6px] top-5 h-full w-px bg-gradient-to-b from-ink/15 to-ink/5" aria-hidden="true" />
                  )}
                  <span className="relative mt-1.5 grid h-3.5 w-3.5 shrink-0 place-items-center" aria-hidden="true">
                    <span className={`h-3.5 w-3.5 rounded-full border ${i === 0 ? 'border-gold/50 bg-gold/15' : 'border-ink/20 bg-ink/5'}`} />
                    {i === 0 && <span className="pulse-dot absolute h-1.5 w-1.5 rounded-full bg-gold" />}
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-ink/90">{t(item.title)}</h3>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink/65">{t(item.text)}</p>
                    <a href={item.href} onClick={(event) => {
                      event.preventDefault();
                      if (item.href.startsWith('#')) goTo(item.href.slice(1));
                      else onNavigate(item.href);
                    }} className="link-underline mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-gold">
                      {t(item.cta)}<ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Connect */}
        <section id="connect" className="relative scroll-mt-24 py-20">
          <div className="reveal relative overflow-hidden rounded-3xl border border-ink/10 bg-gradient-to-br from-surface/90 to-surface/40 p-8 backdrop-blur-sm sm:p-14">
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-accent/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-accent2/10 blur-3xl" />

            <p className="font-mono text-xs font-medium tracking-[0.08em] text-gold">{t(COPY.connect.label)}</p>
            <h2 className="mt-3 max-w-xl font-display text-3xl font-bold tracking-tight sm:text-5xl">
              {t(COPY.connect.heading)}
            </h2>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-ink/60 sm:text-base">{t(COPY.connect.sub)}</p>

            <div className="mt-9 grid gap-3 sm:grid-cols-2">
              {[
                { icon: <GithubLogo className="h-5 w-5" weight="fill" />, label: 'GitHub', handle: 'paul010', href: SOCIALS.github, external: true, mail: false },
                { icon: <YoutubeLogo className="h-5 w-5" weight="fill" />, label: 'YouTube', handle: '@dalei2025', href: SOCIALS.youtube, external: true, mail: false },
                { icon: <Coffee className="h-5 w-5" weight="fill" />, label: 'Buy Me a Coffee', handle: '/dalei', href: SOCIALS.coffee, external: true, mail: false },
                { icon: <XLogo className="h-[18px] w-[18px]" />, label: 'X / Twitter', handle: '@paul010318', href: SOCIALS.twitter, external: true, mail: false },
                { icon: <NotionLogo className="h-5 w-5" />, label: 'Notion', handle: 'AI Agent Club', href: SOCIALS.notion, external: true, mail: false },
                { icon: <EnvelopeSimple className="h-5 w-5" />, label: 'Email', handle: getEmail(), href: `mailto:${getEmail()}`, external: false },
              ].map((s, i) => (
                <a
                  key={s.label}
                  href={s.href}
                  target={s.external ? '_blank' : undefined}
                  rel={s.external ? 'noreferrer' : undefined}
                  className="reveal group flex items-center gap-3 rounded-xl border border-ink/10 bg-ink/5 p-4 transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:bg-ink/[0.08]"
                  style={{ transitionDelay: `${i * 80}ms` }}
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-ink/5 text-ink/80 transition-colors group-hover:text-accent">
                    {s.icon}
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="text-sm font-semibold">{s.label}</span>
                    <span className="truncate font-mono text-xs text-ink/45">{s.handle}</span>
                  </span>
                  <ArrowUpRight className="ml-auto h-4 w-4 shrink-0 text-ink/30 transition-all group-hover:translate-x-0.5 group-hover:text-accent" />
                </a>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer - a small editorial colophon: brand, numbered site index, socials. */}
      <footer className="border-t border-ink/10">
        <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
          <div className="flex flex-col gap-10 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-xs">
              <div className="flex items-center gap-2.5 font-display text-base font-semibold">
                <span className="grid h-7 w-7 place-items-center rounded-md border border-ink/15 bg-ink/5 font-mono text-xs text-gold">大</span>
                Da Lei · 大雷
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink/70">
                {t({
                  en: 'Tools to try, lessons to follow, and notes from the process. Source links and credits live with each project.',
                  zh: '工具可以试，课程可以跟着做。项目来源和相关资料，都放在各自的页面里。',
                })}
              </p>
            </div>

            <nav className="grid grid-cols-2 gap-x-10 gap-y-2.5" aria-label={t({ en: 'Site index', zh: '站点索引' })}>
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => goTo(item.id)}
                  className="flex items-center gap-2 text-left text-sm text-ink/70 transition-colors hover:text-ink"
                >
                  {t(item.label)}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-4 text-ink/50">
              <a href={SOCIALS.github} target="_blank" rel="noreferrer" className="transition-colors hover:text-ink" aria-label="GitHub">
                <GithubLogo className="h-5 w-5" weight="fill" />
              </a>
              <a href={SOCIALS.youtube} target="_blank" rel="noreferrer" className="transition-colors hover:text-ink" aria-label="YouTube">
                <YoutubeLogo className="h-5 w-5" weight="fill" />
              </a>
              <a href={SOCIALS.twitter} target="_blank" rel="noreferrer" className="transition-colors hover:text-ink" aria-label="X">
                <XLogo className="h-[18px] w-[18px]" />
              </a>
              <a href={`mailto:${getEmail()}`} className="transition-colors hover:text-ink" aria-label="Email">
                <EnvelopeSimple className="h-5 w-5" />
              </a>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-ink/10 pt-5 sm:flex-row">
            <p className="font-mono text-xs text-ink/70">
              © {new Date().getFullYear()} Da Lei · {t(COPY.footer.tagline)}
            </p>
            <button
              onClick={() => goTo('home')}
              className="inline-flex items-center gap-1 rounded-full border border-ink/15 bg-ink/5 px-3 py-1.5 font-mono text-[11px] text-ink/70 transition-colors hover:border-gold/50 hover:text-ink"
              aria-label={t({ en: 'Back to top', zh: '回到顶部' })}
            >
              ↑ {t({ en: 'Back to top', zh: '回到顶部' })}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
