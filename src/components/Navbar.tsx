import { Menu, X } from 'lucide-react';
import { useState } from 'react';

interface NavbarProps {
  scrolled: boolean;
  hidden?: boolean;
}

const NAV_LINKS = [
  { href: '#about', label: '小组首页' },
  { href: '#projects', label: '项目作品' },
  { href: '#members', label: '小组成员' },
];

export function Navbar({ scrolled, hidden = false }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header
      id="top"
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
        hidden ? 'pointer-events-none -translate-y-4 opacity-0' : 'translate-y-0 opacity-100'
      } ${
        scrolled
          ? 'border-b border-[#d4e0f8]/10 bg-[#07090f]/92'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-[72px] w-full max-w-[1180px] items-center justify-between gap-8 px-6 sm:px-10">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#top"
          aria-label="小组主页，返回页面顶部"
          className="shrink-0 whitespace-nowrap text-[24px] font-extrabold tracking-[-0.08em] text-[#f3f6fc] transition-opacity duration-150 hover:opacity-85"
        >
          T<span className="text-[#7ea6ff]">.</span>
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="主导航"
          className="hidden items-center gap-9 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="group relative shrink-0 whitespace-nowrap py-1 text-[13px] font-medium tracking-[0.02em] text-[#98a6c0] transition-colors duration-150 hover:text-[#f3f6fc]"
            >
              {item.label}
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-[#7ea6ff] transition-transform duration-200 group-hover:scale-x-100"
              />
            </a>
          ))}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden shrink-0 items-center md:flex">
          <a
            href="#projects"
            className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#d4e0f8]/18 bg-[#101624] px-4 text-[13px] font-medium text-[#f3f6fc] transition-all duration-150 hover:-translate-y-0.5 hover:border-[#7ea6ff]/50 hover:bg-[#151e31]"
          >
            <span>浏览项目</span>
            <span aria-hidden="true" className="text-[#7ea6ff]">
              ↗
            </span>
          </a>
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="mobile-site-nav"
          aria-label={menuOpen ? '关闭导航菜单' : '打开导航菜单'}
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#d4e0f8]/15 bg-[#0e1320] text-[#f3f6fc] transition-colors duration-150 hover:border-[#d4e0f8]/30 md:hidden"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <nav
          id="mobile-site-nav"
          aria-label="移动端导航"
          className="border-t border-[#d4e0f8]/10 bg-[#0b0f19] px-6 py-4 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-[15px] font-medium text-[#c5d1e8] transition-colors hover:bg-[#131a2b] hover:text-white"
              >
                {item.label}
              </a>
            ))}
            <a
              href="#projects"
              onClick={() => setMenuOpen(false)}
              className="mt-2 flex min-h-[44px] items-center justify-between rounded-lg border border-[#d4e0f8]/16 bg-[#131a2b] px-4 text-[14px] font-medium text-[#f3f6fc]"
            >
              <span>浏览项目</span>
              <span aria-hidden="true" className="text-[#7ea6ff]">
                ↗
              </span>
            </a>
          </div>
        </nav>
      )}
    </header>
  );
}
