import { useState } from 'react';

interface CodeRow {
  label: string;
  barWidth: string;
  barGradient: string;
  ratio: string;
}

const CODE_ROWS: CodeRow[] = [
  {
    label: 'src',
    barWidth: '80%',
    barGradient: 'from-[#6f9eff] to-[#b5ceff]',
    ratio: '62%',
  },
  {
    label: 'tests',
    barWidth: '48%',
    barGradient: 'from-[#8c84f5] to-[#c4bfff]',
    ratio: '26%',
  },
  {
    label: 'docs',
    barWidth: '28%',
    barGradient: 'from-[#6bc4d6] to-[#b4ebf2]',
    ratio: '12%',
  },
];

export function CodeCountVisual() {
  const [activeIndex, setActiveIndex] = useState<number>(0);

  return (
    <div
      className="relative flex h-[290px] w-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.08] bg-[#090d16]/90 p-7 sm:h-[330px] sm:p-10"
      aria-hidden="true"
    >
      {/* Fine architectural studio grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(rgba(210,224,255,0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(210,224,255,0.055) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />
      <div
        className="pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full opacity-30"
        style={{
          background: 'radial-gradient(circle, rgba(126,166,255,0.38), transparent 70%)',
        }}
      />

      {/* Minimalist studio analysis panel */}
      <div className="relative z-10 w-full max-w-[360px] rounded-xl border border-white/[0.11] bg-[#0d1321] p-6 shadow-[0_28px_60px_rgba(0,0,0,0.52)] transition-transform duration-300 ease-out group-hover:-translate-y-1">
        <div className="mb-5 flex items-center justify-between border-b border-white/[0.07] pb-3.5">
          <div className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-white/40" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
          </div>
          <span className="font-mono text-[10px] tracking-[0.16em] text-[#7b8dab]">
            CODE ANALYSIS
          </span>
        </div>

        <div className="space-y-3.5">
          {CODE_ROWS.map((row, idx) => {
            const isActive = activeIndex === idx;
            return (
              <div
                key={row.label}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`flex items-center gap-3.5 rounded-lg px-2 py-1.5 transition-colors duration-150 ${
                  isActive ? 'bg-white/[0.045]' : 'bg-transparent'
                }`}
              >
                <span className="w-11 font-mono text-[11px] text-[#c2d0ea]">
                  {row.label}
                </span>
                <div className="h-[5px] flex-1 overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className={`h-full origin-left rounded-full bg-gradient-to-r ${row.barGradient} transition-transform duration-300`}
                    style={{
                      width: row.barWidth,
                      transform: isActive ? 'scaleX(1.03)' : 'scaleX(1)',
                    }}
                  />
                </div>
                <span className="w-9 text-right font-mono text-[11px] tabular-nums text-[#8596b5]">
                  {row.ratio}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-3.5 font-mono text-[10px] tracking-[0.08em] text-[#7888a6]">
          <span>LOCAL · CSV / JSON</span>
          <span className="text-[12px] text-[#dce7ff]">{'{...}'}</span>
        </div>
      </div>
    </div>
  );
}

interface ExpressionSample {
  left: string;
  op: string;
  right: string;
  result: string;
}

const EXPRESSIONS: ExpressionSample[] = [
  { left: '24', op: '÷', right: '6', result: '4' },
  { left: '12', op: '×', right: '5', result: '60' },
  { left: '45', op: '−', right: '18', result: '27' },
  { left: '36', op: '+', right: '19', result: '55' },
];

const KEYPAD = ['7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+'];

export function ArithmeticVisual() {
  const [sampleIdx, setSampleIdx] = useState(0);
  const current = EXPRESSIONS[sampleIdx];

  const handleKeyHover = (key: string) => {
    if (key === '×') setSampleIdx(1);
    else if (key === '−') setSampleIdx(2);
    else if (key === '+') setSampleIdx(3);
    else setSampleIdx(0);
  };

  return (
    <div
      className="relative flex h-[290px] w-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0c16]/90 p-7 sm:h-[330px] sm:p-10"
      aria-hidden="true"
    >
      {/* Fine architectural studio grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            'linear-gradient(rgba(223,202,160,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(223,202,160,0.05) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />
      <div
        className="pointer-events-none absolute -left-14 -top-14 h-56 w-56 rounded-full opacity-28"
        style={{
          background: 'radial-gradient(circle, rgba(223,202,160,0.3), transparent 70%)',
        }}
      />

      {/* Precision minimalist arithmetic console */}
      <div className="relative z-10 w-full max-w-[268px] rounded-xl border border-white/[0.11] bg-[#111423] p-5 shadow-[0_28px_60px_rgba(0,0,0,0.52)] transition-transform duration-300 ease-out group-hover:-translate-y-1">
        <div className="mb-3.5 flex h-12 items-center justify-end rounded-lg border border-white/[0.07] bg-[#090c16] px-4 font-mono text-[20px] tabular-nums tracking-tight text-[#eef3ff]">
          <span>{current.left}</span>
          <span className="mx-1.5 text-[#889ec9]">{current.op}</span>
          <span>{current.right}</span>
          <span className="mx-1.5 text-[#889ec9]">=</span>
          <strong className="font-semibold text-[#dfcaa0]">{current.result}</strong>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {KEYPAD.map((key) => {
            const isOp = key === '×' || key === '−' || key === '+';
            const isActiveOp =
              (key === '×' && sampleIdx === 1) ||
              (key === '−' && sampleIdx === 2) ||
              (key === '+' && sampleIdx === 3);
            return (
              <div
                key={key}
                onMouseEnter={() => handleKeyHover(key)}
                className={`flex h-8 items-center justify-center rounded-md font-mono text-[12px] transition-colors duration-150 ${
                  isActiveOp
                    ? 'bg-[#dfcaa0] font-semibold text-[#090c16]'
                    : isOp
                      ? 'bg-[#212740] text-[#e2eaff]'
                      : 'bg-[#171d32] text-[#9eb0cf]'
                }`}
              >
                {key}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
