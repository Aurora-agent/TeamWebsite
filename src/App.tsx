import { ArrowUpRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Navbar } from './components/Navbar';
import { ArithmeticVisual, CodeCountVisual } from './components/ProjectVisuals';
import { SceneDock } from './components/SceneDock';
import { ScrollProgressRail } from './components/ScrollProgressRail';
import { SculptureSceneEngine, type StudioAtmosphere } from './three/SculptureScene';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SculptureSceneEngine | null>(null);

  const [webglFallback, setWebglFallback] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  // Interactive 3D studio controls
  const [dockOpen, setDockOpen] = useState(false);
  const [atmosphere, setAtmosphere] = useState<StudioAtmosphere>('obsidian');
  const [manualExplode, setManualExplode] = useState(0);
  const [zenMode, setZenMode] = useState(false);

  // Section reveal states (hero is immediately visible on load)
  const [projectsVisible, setProjectsVisible] = useState(false);
  const [membersVisible, setMembersVisible] = useState(false);
  const projectsRef = useRef<HTMLElement | null>(null);
  const membersRef = useRef<HTMLElement | null>(null);

  const currentYear = new Date().getFullYear();

  // Mount Three.js scene once in an isolated ref container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    let engine: SculptureSceneEngine | null = null;
    try {
      engine = new SculptureSceneEngine(mountEl, {
        scrollProgress: 0,
        atmosphere: 'obsidian',
        manualExplode: 0,
        zenMode: false,
        reducedMotion: motionQuery.matches,
      });
      engineRef.current = engine;
    } catch {
      setWebglFallback(true);
      return;
    }

    const handleMotionChange = (e: MediaQueryListEvent) => {
      engineRef.current?.updateState({ reducedMotion: e.matches });
    };
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      motionQuery.removeEventListener('change', handleMotionChange);
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Push studio control changes to the Three.js engine without tearing down the canvas
  useEffect(() => {
    engineRef.current?.updateState({
      atmosphere,
      manualExplode,
      zenMode,
    });
  }, [atmosphere, manualExplode, zenMode]);

  // Smooth scroll progress tracking for 3D choreography + hairline scroll rail
  useEffect(() => {
    let rafId = 0;

    const updateScroll = () => {
      rafId = 0;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      );
      const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));

      engineRef.current?.updateState({ scrollProgress: progress });
      setScrollProgress(progress);
      setScrolled(scrollTop > 24);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Subtle IntersectionObserver for compositor-only entrance reveals
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setProjectsVisible(true);
      setMembersVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          if (entry.target === projectsRef.current) setProjectsVisible(true);
          if (entry.target === membersRef.current) setMembersVisible(true);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -60px 0px' },
    );

    if (projectsRef.current) observer.observe(projectsRef.current);
    if (membersRef.current) observer.observe(membersRef.current);

    return () => observer.disconnect();
  }, []);

  // Keyboard shortcuts: 'H' toggles scene dock, 'Escape' exits Zen 3D inspection mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.key === 'Escape' && zenMode) {
        setZenMode(false);
      } else if ((e.key === 'h' || e.key === 'H') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zenMode]);

  const handleResetCamera = useCallback(() => {
    engineRef.current?.resetCamera();
  }, []);

  const handleToggleZenMode = useCallback(() => {
    setZenMode((prev) => {
      const next = !prev;
      if (next) setDockOpen(true);
      return next;
    });
  }, []);

  return (
    <div id="top" className="relative min-h-screen bg-[#07090f] text-[#f3f6fc]">
      {/* Fixed Full-Bleed Three.js Architectural Sculpture Canvas */}
      <div
        className={`fixed inset-0 z-0 h-screen w-screen overflow-hidden ${
          zenMode ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'
        }`}
      >
        <div ref={canvasMountRef} className="h-full w-full" />
        {webglFallback && (
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 72% 38%, rgba(114, 152, 240, 0.2), transparent 52%), radial-gradient(circle at 24% 80%, rgba(223, 202, 160, 0.1), transparent 48%), #07090f',
            }}
          />
        )}
      </div>

      {/* Top Navigation Bar */}
      <Navbar scrolled={scrolled} hidden={zenMode} />

      {/* Minimalist Right-Edge Hairline Scroll Progress */}
      <ScrollProgressRail progress={scrollProgress} hidden={zenMode} />

      {/* Foreground Semantic Content Layer */}
      <div
        className={`relative z-10 transition-opacity duration-500 ease-out ${
          zenMode ? 'pointer-events-none select-none opacity-0' : 'opacity-100'
        }`}
      >
        <main>
          {/* ── ACT I: HERO SECTION ─────────────────────────────────────────── */}
          <section
            id="about"
            aria-labelledby="hero-heading"
            className="mx-auto flex min-h-[92vh] w-full max-w-[1180px] items-center px-6 pb-16 pt-28 sm:px-10"
          >
            <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <p className="font-mono text-[11px] font-medium tracking-[0.2em] text-[#8db2ff]">
                  WELCOME TO OUR SPACE
                </p>

                <h1
                  id="hero-heading"
                  className="mt-6 text-[clamp(2.8rem,5.4vw,4.5rem)] font-extrabold leading-[1.08] tracking-[-0.045em] text-[#f4f7ff]"
                >
                  欢迎来到
                  <span className="mt-1.5 block bg-gradient-to-r from-[#f4f7ff] via-[#b7ceff] to-[#86acff] bg-clip-text text-transparent">
                    第33小组主页
                    <span className="text-[#dfcaa0]" aria-hidden="true">
                      .
                    </span>
                  </span>
                </h1>

                <p className="mt-6 text-[20px] font-semibold tracking-[-0.015em] text-[#dce5f7]">
                  网页工具 · 开发实践
                </p>

                <p className="mt-3.5 max-w-[440px] text-[15px] leading-[1.85] text-[#98a6c0]">
                  从代码量统计到四则运算练习，体验我们的小组项目。
                </p>

                <div className="mt-9 flex flex-wrap items-center gap-3.5">
                  <a
                    href="#projects"
                    className="inline-flex h-12 shrink-0 items-center gap-4 whitespace-nowrap rounded-lg bg-[#f3f6fc] px-6 text-[13px] font-semibold text-[#070b14] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#dce8ff]"
                  >
                    <span>浏览项目</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                  <a
                    href="#members"
                    className="inline-flex h-12 shrink-0 items-center gap-4 whitespace-nowrap rounded-lg border border-[#d4e0f8]/20 bg-[#0c111d]/90 px-6 text-[13px] font-medium text-[#e4ecfb] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#7ea6ff]/50 hover:bg-[#131b2e]"
                  >
                    <span>小组成员</span>
                    <span aria-hidden="true" className="text-[#7ea6ff]">
                      ↓
                    </span>
                  </a>
                </div>

                <div className="mt-14 flex items-center gap-3.5 font-mono text-[10px] tracking-[0.18em] text-[#6d7d99]">
                  <span aria-hidden="true" className="h-px w-8 bg-[#6d7d99]/70" />
                  <span>WEB TOOLS · TEAM PROJECTS</span>
                </div>
              </div>

              {/* Open right viewport breathing frame showcasing the 3D sculpture */}
              <div className="hidden min-h-[420px] lg:col-span-6 lg:block" aria-hidden="true" />
            </div>
          </section>

          {/* ── ACT II: PURE WORDLESS AESTHETIC VISUAL INTERLUDE I ──────────── */}
          {/* Zero text, zero cards — full-bleed scroll-choreographed 3D mechanical bloom */}
          <section
            aria-hidden="true"
            className="pointer-events-none h-[84vh] min-h-[520px] w-full"
          />

          {/* ── ACT III: PROJECTS SECTION (Big-Tech Editorial Alternating Showcase) ── */}
          <section
            id="projects"
            ref={projectsRef}
            aria-labelledby="projects-heading"
            className="relative scroll-mt-20 py-28 sm:py-36"
            style={{
              background:
                'linear-gradient(180deg, rgba(7,9,15,0) 0%, rgba(7,9,15,0.86) 11%, rgba(7,9,15,0.92) 89%, rgba(7,9,15,0) 100%)',
            }}
          >
            <div
              className="reveal-block mx-auto w-full max-w-[1180px] px-6 sm:px-10"
              data-visible={projectsVisible ? 'true' : 'false'}
            >
              {/* Editorial section header */}
              <div className="grid grid-cols-1 items-end gap-6 border-b border-white/[0.08] pb-12 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-[#8db2ff]">
                    01 · SELECTED WORK
                  </p>
                  <h2
                    id="projects-heading"
                    className="mt-4 text-[clamp(2.2rem,4vw,3.35rem)] font-bold leading-[1.1] tracking-[-0.04em] text-[#f5f7fc]"
                  >
                    项目作品
                    <span className="text-[#dfcaa0]" aria-hidden="true">
                      .
                    </span>
                  </h2>
                </div>
                <p className="text-[15px] leading-[1.7] text-[#8f9db8] lg:col-span-5 lg:pb-1 lg:text-right">
                  浏览项目简介，打开在线版本体验。
                </p>
              </div>

              {/* Project 01: 代码量统计 — Asymmetric 12-col feature row */}
              <article className="group grid grid-cols-1 items-center gap-10 border-b border-white/[0.08] py-16 lg:grid-cols-12 lg:gap-16 lg:py-24">
                <div className="lg:col-span-6">
                  <CodeCountVisual />
                </div>

                <div className="flex flex-col lg:col-span-6">
                  <div className="flex items-center gap-2.5 font-mono text-[11px] tracking-[0.14em] text-[#7f90ae]">
                    <span>PROJECT 01</span>
                    <span aria-hidden="true">·</span>
                    <span>WEB APP</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans tracking-[0.04em] text-[#9eb4dc]">代码分析</span>
                  </div>

                  <h3 className="mt-5 text-[clamp(1.75rem,2.6vw,2.35rem)] font-bold leading-[1.18] tracking-[-0.03em] text-[#f5f7fc]">
                    代码量统计
                  </h3>

                  <div className="mt-6 max-w-[54ch] space-y-4 text-[15px] leading-[1.9] text-[#9aa7c0]">
                    <p>
                      CodeCount
                      用来了解一个代码库有多大、主要使用哪些语言。选择或拖入项目文件夹后，工具直接在浏览器里分析文件，支持按{' '}
                      <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[13px] text-[#dce8ff]">
                        .gitignore
                      </code>{' '}
                      或自定义排除目录缩小统计范围，并自动跳过二进制文件。源码全程留在本地。
                    </p>
                    <p>
                      结果按语言汇总文件数、代码行、注释行和空白行。语言规模图可以比较各语言的代码量，行构成图展示不同类型行数的占比，明细表支持排序。统计结果可导出为
                      CSV 或 JSON，方便保存或进一步分析。
                    </p>
                  </div>

                  <div className="mt-9">
                    <a
                      href="https://codecount-analyzer.genshin8888.chatgpt.site"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="打开代码量统计项目"
                      className="group/link inline-flex items-center gap-2.5 border-b border-white/20 pb-2 text-[14px] font-semibold text-[#f3f6fc] transition-colors duration-200 hover:border-[#7ea6ff] hover:text-[#b9d2ff]"
                    >
                      <span>访问项目</span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="h-4 w-4 text-[#7ea6ff] transition-transform duration-200 group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5"
                      />
                    </a>
                  </div>
                </div>
              </article>

              {/* Project 02: 四则运算 — Reversed 12-col feature row for editorial rhythm */}
              <article className="group grid grid-cols-1 items-center gap-10 py-16 lg:grid-cols-12 lg:gap-16 lg:py-24">
                <div className="order-2 flex flex-col lg:order-1 lg:col-span-6">
                  <div className="flex items-center gap-2.5 font-mono text-[11px] tracking-[0.14em] text-[#7f90ae]">
                    <span>PROJECT 02</span>
                    <span aria-hidden="true">·</span>
                    <span>WEB APP</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans tracking-[0.04em] text-[#dfcaa0]">数学工具</span>
                  </div>

                  <h3 className="mt-5 text-[clamp(1.75rem,2.6vw,2.35rem)] font-bold leading-[1.18] tracking-[-0.03em] text-[#f5f7fc]">
                    四则运算
                  </h3>

                  <div className="mt-6 max-w-[54ch] space-y-4 text-[15px] leading-[1.9] text-[#9aa7c0]">
                    <p>
                      「算术之间」提供在线练习和图片批改。练习时可设置题量、操作数范围和运算步数，选择练习的运算类型及是否包含括号。在线作答支持计时、暂停和续答，交卷后可查看正确率、错题和每道题的正确答案。
                    </p>
                    <p>
                      已有纸面练习时，可以导入清晰的印刷体算式照片。工具会在浏览器中识别算式和作答内容，核对或修正后即可自动批改。照片在本地处理，完成的练习和批改结果可在当前浏览器的历史记录中回看。
                    </p>
                  </div>

                  <div className="mt-9">
                    <a
                      href="https://arithmetic-studio-wht.genshin8888.chatgpt.site"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="打开四则运算项目"
                      className="group/link inline-flex items-center gap-2.5 border-b border-white/20 pb-2 text-[14px] font-semibold text-[#f3f6fc] transition-colors duration-200 hover:border-[#dfcaa0] hover:text-[#f3e3c2]"
                    >
                      <span>访问项目</span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="h-4 w-4 text-[#dfcaa0] transition-transform duration-200 group-hover/link:-translate-y-0.5 group-hover/link:translate-x-0.5"
                      />
                    </a>
                  </div>
                </div>

                <div className="order-1 lg:order-2 lg:col-span-6">
                  <ArithmeticVisual />
                </div>
              </article>
            </div>
          </section>

          {/* ── ACT IV: PURE WORDLESS AESTHETIC VISUAL INTERLUDE II ─────────── */}
          {/* Quiet low-angle architectural convergence right before the pure-black closing stage */}
          <section
            aria-hidden="true"
            className="pointer-events-none h-[58vh] min-h-[380px] w-full"
          />

          {/* ── ACT V: MONUMENTAL PURE-BLACK BOTTOM STAGE (~3/4 Viewport Height) ── */}
          <div className="relative">
            {/* Soft dark transition veil bridging 3D space into pure black */}
            <div
              aria-hidden="true"
              className="pointer-events-none h-24 w-full"
              style={{
                background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, #000000 100%)',
              }}
            />

            <section
              id="members"
              ref={membersRef}
              aria-labelledby="members-heading"
              className="flex min-h-[75vh] flex-col justify-between border-t border-white/[0.08] bg-[#000000] text-[#f5f7fc]"
            >
              {/* Main Big-Tech Editorial Team Directory */}
              <div
                className="reveal-block mx-auto flex w-full max-w-[1180px] flex-1 flex-col justify-center px-6 py-20 sm:px-10 lg:py-24"
                data-visible={membersVisible ? 'true' : 'false'}
              >
                <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-16">
                  {/* Left Editorial Column */}
                  <div className="lg:col-span-5">
                    <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-[#7d8696]">
                      02 · TEAM
                    </p>
                    <h2
                      id="members-heading"
                      className="mt-4 text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.08] tracking-[-0.04em] text-white"
                    >
                      小组成员
                      <span className="text-[#7ea6ff]" aria-hidden="true">
                        .
                      </span>
                    </h2>
                    <p className="mt-5 max-w-[34ch] text-[15px] leading-[1.85] text-[#8a93a3]">
                      在 GitHub 上查看小组成员的公开项目。
                    </p>
                  </div>

                  {/* Right Hairline Directory Rows (Apple / Linear / Vercel style) */}
                  <div className="lg:col-span-7">
                    <div className="divide-y divide-white/[0.1] border-y border-white/[0.1]">
                      <a
                        href="https://github.com/Aurora-agent"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-center justify-between gap-6 py-7 transition-colors duration-200 hover:bg-white/[0.02] sm:px-3 sm:py-8"
                      >
                        <div className="flex items-baseline gap-6 sm:gap-8">
                          <span className="font-mono text-[12px] tabular-nums text-[#596170] transition-colors duration-200 group-hover:text-[#7ea6ff]">
                            01
                          </span>
                          <div>
                            <span className="block text-[21px] font-semibold tracking-[-0.025em] text-white transition-transform duration-200 group-hover:translate-x-1 sm:text-[26px]">
                              Aurora-agent
                            </span>
                            <span className="mt-1.5 block text-[13px] text-[#7b8494]">
                              Aurora-agent 的 GitHub
                            </span>
                          </div>
                        </div>
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.12] text-[#b4becf] transition-all duration-200 group-hover:border-white/40 group-hover:bg-white group-hover:text-black">
                          <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                        </span>
                      </a>

                      <a
                        href="https://github.com/wht-888"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-center justify-between gap-6 py-7 transition-colors duration-200 hover:bg-white/[0.02] sm:px-3 sm:py-8"
                      >
                        <div className="flex items-baseline gap-6 sm:gap-8">
                          <span className="font-mono text-[12px] tabular-nums text-[#596170] transition-colors duration-200 group-hover:text-[#dfcaa0]">
                            02
                          </span>
                          <div>
                            <span className="block text-[21px] font-semibold tracking-[-0.025em] text-white transition-transform duration-200 group-hover:translate-x-1 sm:text-[26px]">
                              wht-888
                            </span>
                            <span className="mt-1.5 block text-[13px] text-[#7b8494]">
                              wht-888 的 GitHub
                            </span>
                          </div>
                        </div>
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/[0.12] text-[#b4becf] transition-all duration-200 group-hover:border-white/40 group-hover:bg-white group-hover:text-black">
                          <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                        </span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Integrated Quiet Colophon Footer (unified inside the pure-black closing stage) */}
              <footer className="border-t border-white/[0.08]">
                <div className="mx-auto flex w-full max-w-[1180px] flex-col justify-between gap-5 px-6 pb-20 pt-7 text-[12px] text-[#6d7585] sm:flex-row sm:items-center sm:px-10 sm:pb-12">
                  <div className="flex items-center gap-4">
                    <a
                      href="#top"
                      aria-label="小组主页，返回页面顶部"
                      className="text-[20px] font-extrabold tracking-[-0.08em] text-white"
                    >
                      T<span className="text-[#7ea6ff]">.</span>
                    </a>
                    <span className="hidden h-3 w-px bg-white/15 sm:inline-block" aria-hidden="true" />
                    <span className="text-[#767f90]">第33小组主页 · 网页工具 · 开发实践</span>
                  </div>

                  <span className="tabular-nums text-[#666e7d]">
                    © {currentYear} 小组主页. Made with curiosity.
                  </span>

                  <div className="flex items-center gap-6">
                    <a
                      href="#about"
                      className="transition-colors duration-150 hover:text-white"
                    >
                      小组首页
                    </a>
                    <a
                      href="#projects"
                      className="transition-colors duration-150 hover:text-white"
                    >
                      项目作品
                    </a>
                    <a
                      href="#top"
                      className="font-medium text-[#adb6c7] transition-colors duration-150 hover:text-white"
                    >
                      返回顶部 ↑
                    </a>
                  </div>
                </div>
              </footer>
            </section>
          </div>
        </main>
      </div>

      {/* Collapsible Bottom 3D Studio Control Dock (also remains accessible in Zen mode) */}
      <SceneDock
        open={dockOpen}
        onToggleOpen={() => setDockOpen((prev) => !prev)}
        atmosphere={atmosphere}
        onChangeAtmosphere={setAtmosphere}
        manualExplode={manualExplode}
        onChangeExplode={setManualExplode}
        zenMode={zenMode}
        onToggleZenMode={handleToggleZenMode}
        onResetCamera={handleResetCamera}
      />
    </div>
  );
}
