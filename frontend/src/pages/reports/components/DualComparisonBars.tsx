import React from 'react';
import { AnimatedProgressBar } from './AnimatedProgressBar';
import { DualHistogram3D } from './DualHistogram3D';
import { format1Dec, trunc1Dec } from '../../../utils';

interface DualComparisonBarsProps {
  classA: any;
  classB: any;
  compareClassAId: string;
  compareClassBId: string;
}

export const DualComparisonBars: React.FC<DualComparisonBarsProps> = ({
  classA,
  classB,
  compareClassAId,
  compareClassBId,
}) => {
  const pillars = [
    {
      key: 'c1',
      label: 'Từ Vựng',
      weight: '30%',
      valA: Number(classA.avgCheck1 || 0),
      valB: Number(classB.avgCheck1 || 0),
      delay: 180,
    },
    {
      key: 'c2',
      label: 'Ngữ Pháp',
      weight: '30%',
      valA: Number(classA.avgCheck2 || 0),
      valB: Number(classB.avgCheck2 || 0),
      delay: 240,
    },
    {
      key: 'hw',
      label: 'BTVN',
      weight: '5%',
      valA: Number(classA.avgHomework || 0),
      valB: Number(classB.avgHomework || 0),
      delay: 300,
    },
    {
      key: 'mt',
      label: 'Luyện Đề',
      weight: '35%',
      valA: Number(classA.avgMockTest || 0),
      valB: Number(classB.avgMockTest || 0),
      delay: 360,
    },
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 pt-1 animate-cascade-3 min-w-0">
      {/* Left: Flush Dual Progress Bars for 4 Pillars */}
      <div className="p-5 rounded-2xl bg-white border-0 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] min-w-0 overflow-hidden space-y-4">
        <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 gap-2">
          <span className="text-sm font-black uppercase tracking-wider text-slate-900">
            So Sánh Thành Phần Điểm
          </span>
          <div className="flex items-center gap-2.5 text-xs font-extrabold">
            <span className="inline-flex items-center gap-1.5 text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg">
              <span className="w-2 h-2 rounded-full bg-blue-600" />
              {classA.name}
            </span>
            <span className="text-slate-400 font-bold text-[11px]">VS</span>
            <span className="inline-flex items-center gap-1.5 text-cyan-700 bg-cyan-50 px-2.5 py-1 rounded-lg">
              <span className="w-2 h-2 rounded-full bg-cyan-500" />
              {classB.name}
            </span>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {pillars.map((p, idx) => {
            const diff = trunc1Dec(p.valA - p.valB);
            const hasBoth = p.valA > 0 && p.valB > 0;
            return (
              <div key={p.key} className={`${idx === 0 ? 'pb-4' : idx === pillars.length - 1 ? 'pt-4' : 'py-4'} space-y-2.5`}>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                      {p.label}
                    </span>
                    <span className="text-[10.5px] font-mono font-bold px-1.5 py-0.2 rounded-md bg-slate-100 text-slate-500">
                      {p.weight}
                    </span>
                  </div>
                  {hasBoth && diff !== 0 && (
                    <span
                      className={`text-[11px] font-mono font-extrabold px-2 py-0.5 rounded-md ${
                        diff > 0 ? 'bg-blue-50 text-blue-700' : 'bg-cyan-50 text-cyan-700'
                      }`}
                    >
                      {diff > 0
                        ? `${classA.name} +${format1Dec(diff)}`
                        : `${classB.name} +${format1Dec(Math.abs(diff))}`}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {/* Class A Flush Bar */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-extrabold text-blue-700 w-24 sm:w-28 truncate shrink-0">
                      {classA.name}
                    </span>
                    <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden min-w-[50px]">
                      <AnimatedProgressBar
                        key={`comp-${p.key}-a-${compareClassAId}-${compareClassBId}-${p.valA}`}
                        pct={(p.valA / 10) * 100}
                        gradientClass="bg-blue-600 rounded-full"
                        delayMs={p.delay}
                        durationSec={0.85}
                      />
                    </div>
                    <span className="text-xs font-mono font-black text-blue-700 w-12 text-right shrink-0 tabular-nums">
                      {p.valA > 0 ? format1Dec(p.valA) : '-'}
                    </span>
                  </div>

                  {/* Class B Flush Bar */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-xs font-extrabold text-cyan-700 w-24 sm:w-28 truncate shrink-0">
                      {classB.name}
                    </span>
                    <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden min-w-[50px]">
                      <AnimatedProgressBar
                        key={`comp-${p.key}-b-${compareClassAId}-${compareClassBId}-${p.valB}`}
                        pct={(p.valB / 10) * 100}
                        gradientClass="bg-cyan-500 rounded-full"
                        delayMs={p.delay}
                        durationSec={0.85}
                      />
                    </div>
                    <span className="text-xs font-mono font-black text-cyan-700 w-12 text-right shrink-0 tabular-nums">
                      {p.valB > 0 ? format1Dec(p.valB) : '-'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: 6-Tier Academic Distribution Histogram */}
      <div className="p-5 rounded-2xl bg-white border-0 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] min-w-0 overflow-hidden space-y-4">
        <div className="flex flex-wrap items-center justify-between border-b border-slate-100 pb-3 gap-2">
          <span className="text-sm font-black uppercase tracking-wider text-slate-900">
            Phân Bố Học Lực
          </span>
          <div className="flex items-center gap-2.5 text-xs font-extrabold">
            <span className="text-blue-700">
              {classA.name} <span className="text-[11px] font-bold text-slate-400">({classA.studentCount} HS)</span>
            </span>
            <span className="text-slate-400 font-bold text-[11px]">VS</span>
            <span className="text-cyan-700">
              {classB.name} <span className="text-[11px] font-bold text-slate-400">({classB.studentCount} HS)</span>
            </span>
          </div>
        </div>

        <DualHistogram3D classA={classA} classB={classB} />
      </div>
    </div>
  );
};
