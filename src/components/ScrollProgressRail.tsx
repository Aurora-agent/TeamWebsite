interface ScrollProgressRailProps {
  progress: number;
  hidden?: boolean;
}

export function ScrollProgressRail({ progress, hidden = false }: ScrollProgressRailProps) {
  const clamped = Math.max(0, Math.min(1, progress));

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed right-6 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center transition-opacity duration-300 lg:flex ${
        hidden ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="relative h-40 w-px bg-[#d4e0f8]/15">
        <div
          className="absolute inset-x-0 top-0 w-px origin-top bg-[#7ea6ff]"
          style={{
            height: '100%',
            transform: `scaleY(${Math.max(0.06, clamped)})`,
          }}
        />
      </div>
    </div>
  );
}
