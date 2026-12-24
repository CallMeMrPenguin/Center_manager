import React, { useState, useMemo } from 'react';
import { Info } from 'lucide-react';
import { GradeTypeItem } from '../../../types';
import { SummaryTooltipCard } from './SummaryTooltipCard';
import { DistributionSummaryStrip } from './DistributionSummaryStrip';
import { DistributionStats } from '../utils/distributionAnalytics';
import { trunc1Dec, format1Dec } from '../../../utils';

interface SummaryStripProps {
  engine: any;
  gradeTypesList: GradeTypeItem[];
  hasSelectedStudent?: boolean;
  chartViewMode?: 'timeline' | 'distribution';
  distributionStats?: DistributionStats;
}

const getGtMetric = (engine: any, prefix: 'std_dev' | 'ema' | 'pred', gtId: string, fallback: number): number => {
  const direct = engine[`${prefix}_${gtId}`];
  if (direct != null && !isNaN(Number(direct))) return Number(direct);
  if (gtId === 'check_1' || gtId === 'c1' || gtId === 'vocab') {
    const val = engine[`${prefix}_c1`] ?? engine[`${prefix}_check_1`] ?? engine[`${prefix}_vocab`];
    if (val != null && !isNaN(Number(val))) return Number(val);
  } else if (gtId === 'check_2' || gtId === 'c2' || gtId === 'grammar') {
    const val = engine[`${prefix}_c2`] ?? engine[`${prefix}_check_2`] ?? engine[`${prefix}_grammar`];
    if (val != null && !isNaN(Number(val))) return Number(val);
  } else if (gtId === 'homework' || gtId === 'hw') {
    const val = engine[`${prefix}_hw`] ?? engine[`${prefix}_homework`];
    if (val != null && !isNaN(Number(val))) return Number(val);
  } else if (gtId === 'mock_test' || gtId === 'mt') {
    const val = engine[`${prefix}_mt`] ?? engine[`${prefix}_mock_test`];
    if (val != null && !isNaN(Number(val))) return Number(val);
  }
  return fallback;
};

export const SummaryStrip: React.FC<SummaryStripProps> = React.memo(({
  engine,
  gradeTypesList,
  chartViewMode = 'timeline',
  distributionStats,
}) => {
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);

  const safeEngine = useMemo(() => {
    const e = engine || {};
    return {
      performance_index: e.performance_index != null ? Number(e.performance_index) : 0,
      predicted_next: e.predicted_next != null ? e.predicted_next : '-',
      prediction_model: e.prediction_model || 'Smart Predict',
      pred_c1: e.pred_c1 ?? 0,
      pred_c2: e.pred_c2 ?? 0,
      pred_hw: e.pred_hw ?? 0,
      pred_mt: e.pred_mt ?? e.pred_mock_test ?? 0,
      pred_mock_test: e.pred_mock_test ?? e.pred_mt ?? 0,
      ema_level: e.ema_level != null ? Number(e.ema_level) : 0,
      ema_c1: e.ema_c1 ?? e.ema_check_1 ?? 0,
      ema_c2: e.ema_c2 ?? e.ema_check_2 ?? 0,
      ema_hw: e.ema_hw ?? e.ema_homework ?? 0,
      ema_mt: e.ema_mt ?? e.ema_mock_test ?? 0,
      ema_mock_test: e.ema_mock_test ?? e.ema_mt ?? 0,
      std_dev: e.std_dev != null ? Number(e.std_dev) : 0,
      std_dev_c1: e.std_dev_c1 ?? e.std_dev_check_1 ?? 0,
      std_dev_c2: e.std_dev_c2 ?? e.std_dev_check_2 ?? 0,
      std_dev_hw: e.std_dev_hw ?? e.std_dev_homework ?? 0,
      std_dev_mt: e.std_dev_mt ?? e.std_dev_mock_test ?? 0,
      std_dev_mock_test: e.std_dev_mock_test ?? e.std_dev_mt ?? 0,
      consistency_label: e.consistency_label || 'Ổn định',
      trend_slope: e.trend_slope != null ? Number(e.trend_slope) : 0,
      trend_label: e.trend_label || 'Duy trì ổn định',
      rating_label: e.rating_label || 'Chưa xếp loại',
      recommendations: Array.isArray(e.recommendations) ? e.recommendations : [],
      ...e,
    };
  }, [engine]);

  if (chartViewMode === 'distribution' && distributionStats) {
    return <DistributionSummaryStrip distributionStats={distributionStats} />;
  }

  const weightFormula = gradeTypesList.length > 0
    ? gradeTypesList.map((gt) => `${gt.weight}% ${gt.label}`).join(' + ')
    : '30% Từ Vựng + 30% Ngữ Pháp + 5% BTVN + 35% Luyện Đề';

  const pi = safeEngine.performance_index;
  const piInfo = pi < 35 ? { color: 'text-rose-600', label: 'Mức Kém (<35)', sub: 'text-rose-600 font-extrabold' }
    : pi < 50 ? { color: 'text-orange-600', label: 'Mức Yếu (35-49)', sub: 'text-orange-600 font-bold' }
    : pi < 65 ? { color: 'text-amber-600', label: 'Mức Trung Bình (50-64)', sub: 'text-amber-600 font-bold' }
    : pi < 80 ? { color: 'text-cyan-600', label: 'Mức Khá (65-79)', sub: 'text-cyan-600 font-bold' }
    : pi < 90 ? { color: 'text-blue-600', label: 'Mức Giỏi (80-89)', sub: 'text-blue-600 font-bold' }
    : { color: 'text-emerald-600', label: 'Mức Xuất Sắc (≥90)', sub: 'text-emerald-600 font-bold' };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 bg-white rounded-2xl text-center items-center relative shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
      {/* 1. Next Session Prediction */}
      <div
        className="relative group p-3 cursor-pointer transition-colors hover:bg-slate-50/80"
        onMouseEnter={() => setActiveTooltip('forecast')}
        onMouseLeave={() => setActiveTooltip(null)}
        onClick={() => setActiveTooltip(activeTooltip === 'forecast' ? null : 'forecast')}
      >
        <div className="flex items-center justify-center gap-1">
          <span className="text-[10px] font-black uppercase text-slate-500 block group-hover:text-blue-600 transition-colors">
            Dự Đoán Buổi Tới
          </span>
          <Info size={11} className="text-slate-400" />
        </div>
        <span className="text-base font-black text-blue-600 font-mono">{safeEngine.predicted_next} Điểm</span>
        <span className="text-[10px] text-slate-500 font-semibold block">{safeEngine.prediction_model}</span>

        {activeTooltip === 'forecast' && (
          <SummaryTooltipCard
            title="Dự Đoán Điểm Buổi Tiếp Theo"
            titleColor="text-blue-700"
            align="left"
            onClose={() => setActiveTooltip(null)}
            whatItReflects="Điểm số dự kiến ở buổi học tiếp theo tính theo trọng số 4 trụ cột hiện hành và chuỗi thời gian thực tế."
            footer={
              <div className="space-y-1">
                <span className="font-bold text-slate-700 block">Mô hình ({safeEngine.prediction_model}):</span>
                <div className="flex flex-wrap items-center gap-1 text-[9.5px]">
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono">&lt;3 buổi: Bayes</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono">3-19 buổi: Decay</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono">≥20 buổi: Holt</span>
                </div>
              </div>
            }
          >
            <div className="bg-slate-50 p-2.5 rounded-xl space-y-1.5 font-mono text-[10px]">
              <div className="text-slate-600 font-bold border-b border-slate-200/80 pb-1 font-sans text-[10px]">
                {weightFormula}
              </div>
              {gradeTypesList.map((gt) => {
                const predVal = getGtMetric(safeEngine, 'pred', gt.id, 0);
                return (
                  <div key={gt.id} className="flex items-center justify-between font-extrabold" style={{ color: gt.color || '#2563eb' }}>
                    <span>{gt.label} ({gt.weight}%):</span>
                    <span className="font-black">{predVal > 0 ? `${format1Dec(predVal)} đ` : '-'}</span>
                  </div>
                );
              })}
            </div>
          </SummaryTooltipCard>
        )}
      </div>

      {/* 2. EMA Skill Level */}
      <div
        className="relative group p-3 cursor-pointer transition-colors hover:bg-slate-50/80"
        onMouseEnter={() => setActiveTooltip('ema')}
        onMouseLeave={() => setActiveTooltip(null)}
        onClick={() => setActiveTooltip(activeTooltip === 'ema' ? null : 'ema')}
      >
        <div className="flex items-center justify-center gap-1">
          <span className="text-[10px] font-black uppercase text-slate-500 block group-hover:text-emerald-600 transition-colors">
            Trình Độ EMA
          </span>
          <Info size={11} className="text-slate-400" />
        </div>
        <span className={`text-base font-black font-mono ${
          safeEngine.ema_level < 4.6 ? 'text-rose-600' :
          safeEngine.ema_level < 6.0 ? 'text-amber-600' :
          safeEngine.ema_level < 8.0 ? 'text-blue-600' : 'text-emerald-600'
        }`}>{format1Dec(safeEngine.ema_level)}</span>
        <span className="text-[10px] text-slate-500 font-semibold block">Phong Độ Gần Nhất</span>

        {activeTooltip === 'ema' && (
          <SummaryTooltipCard
            title="Trình Độ Năng Lực Hiện Tại (EMA)"
            titleColor="text-emerald-700"
            align="left"
            onClose={() => setActiveTooltip(null)}
            whatItReflects="Năng lực học thuật thực chất trong 3-4 buổi học gần nhất qua trung bình trượt hàm mũ có trọng số."
            footer={
              <div className="grid grid-cols-2 gap-1 text-[10px] font-bold">
                <span className="text-emerald-700">≥ 8.0: Giỏi</span>
                <span className="text-blue-700">7.0 - 7.9: Khá</span>
                <span className="text-amber-700">4.6 - 6.9: Trung Bình</span>
                <span className="text-rose-700">&lt; 4.6: Yếu</span>
              </div>
            }
          >
            <div className="bg-slate-50 p-2.5 rounded-xl space-y-1 font-mono text-[10px]">
              <div className="text-slate-600 font-bold border-b border-slate-200/80 pb-1">EMA = 0.5 × Mới + 0.5 × Cũ</div>
              {gradeTypesList.map((gt) => {
                const emaVal = getGtMetric(safeEngine, 'ema', gt.id, 0);
                return (
                  <div key={gt.id} className="flex items-center justify-between font-extrabold" style={{ color: gt.color || '#2563eb' }}>
                    <span>{gt.label} EMA:</span>
                    <span className="font-black">{emaVal > 0 ? `${format1Dec(emaVal)} đ` : '-'}</span>
                  </div>
                );
              })}
            </div>
          </SummaryTooltipCard>
        )}
      </div>

      {/* 3. Volatility / Standard Deviation (SD) */}
      <div
        className="relative group p-3 cursor-pointer transition-colors hover:bg-slate-50/80"
        onMouseEnter={() => setActiveTooltip('sd')}
        onMouseLeave={() => setActiveTooltip(null)}
        onClick={() => setActiveTooltip(activeTooltip === 'sd' ? null : 'sd')}
      >
        <div className="flex items-center justify-center gap-1">
          <span className="text-[10px] font-black uppercase text-slate-500 block group-hover:text-cyan-600 transition-colors">
            Độ Biến Động (SD)
          </span>
          <Info size={11} className="text-slate-400" />
        </div>
        <span className={`text-base font-black font-mono ${
          safeEngine.std_dev > 2.0 ? 'text-rose-600' :
          safeEngine.std_dev > 1.0 ? 'text-amber-600' :
          safeEngine.std_dev < 0.5 ? 'text-emerald-600' : 'text-cyan-600'
        }`}>σ = {trunc1Dec(safeEngine.std_dev)}</span>
        <span className={`text-[10px] font-bold block truncate ${
          safeEngine.consistency_label?.includes('mạnh') ? 'text-rose-600 font-extrabold' :
          safeEngine.consistency_label?.includes('Biến động') ? 'text-amber-600' :
          safeEngine.consistency_label?.includes('Rất ổn định') ? 'text-emerald-600' : 'text-slate-500'
        }`}>{safeEngine.consistency_label}</span>

        {activeTooltip === 'sd' && (
          <SummaryTooltipCard
            title="Độ Ổn Định & Biến Động Điểm Số (SD)"
            titleColor="text-cyan-700"
            align="center"
            onClose={() => setActiveTooltip(null)}
            whatItReflects="Độ lệch chuẩn dư đo mức độ ổn định hay trồi sụt điểm số giữa các buổi kiểm tra."
            footer={
              <div className="space-y-0.5 text-[10px] font-bold">
                <div className="text-emerald-700">σ &lt; 0.5: Rất Ổn Định</div>
                <div className="text-cyan-700">0.5 - 1.0: Ổn Định</div>
                <div className="text-amber-700">1.1 - 2.2: Biến Động</div>
                <div className="text-rose-700">σ &gt; 2.2: Biến Động Mạnh</div>
              </div>
            }
          >
            <div className="bg-slate-50 p-2.5 rounded-xl space-y-1 font-mono text-[10px]">
              <div className="text-slate-600 font-bold border-b border-slate-200/80 pb-1">σ = Căn bậc hai phương sai dư</div>
              {gradeTypesList.map((gt) => (
                <div key={gt.id} className="flex items-center justify-between font-extrabold" style={{ color: gt.color || '#2563eb' }}>
                  <span>{gt.label} ({gt.weight}%):</span>
                  <span className="font-black">σ = {trunc1Dec(getGtMetric(safeEngine, 'std_dev', gt.id, 0))}</span>
                </div>
              ))}
            </div>
          </SummaryTooltipCard>
        )}
      </div>

      {/* 4. Growth Rate */}
      <div
        className="relative group p-3 cursor-pointer transition-colors hover:bg-slate-50/80"
        onMouseEnter={() => setActiveTooltip('trend')}
        onMouseLeave={() => setActiveTooltip(null)}
        onClick={() => setActiveTooltip(activeTooltip === 'trend' ? null : 'trend')}
      >
        <div className="flex items-center justify-center gap-1">
          <span className="text-[10px] font-black uppercase text-slate-500 block group-hover:text-purple-600 transition-colors">
            Tốc Độ Tăng Trưởng
          </span>
          <Info size={11} className="text-slate-400" />
        </div>
        <span className="text-base font-black text-purple-600 font-mono">
          {safeEngine.trend_slope > 0 ? `+${trunc1Dec(safeEngine.trend_slope)}` : `${trunc1Dec(safeEngine.trend_slope)}`}/buổi
        </span>
        <span className={`text-[10px] font-bold block truncate ${
          safeEngine.trend_label?.includes('Giảm') || safeEngine.trend_label?.includes('Suy giảm') ? 'text-rose-600' :
          safeEngine.trend_label?.includes('Ổn định') ? 'text-slate-500' : 'text-emerald-600'
        }`}>{safeEngine.trend_label}</span>

        {activeTooltip === 'trend' && (
          <SummaryTooltipCard
            title="Tốc Độ Tăng Trưởng (Trend Rate)"
            titleColor="text-purple-700"
            align="center"
            onClose={() => setActiveTooltip(null)}
            whatItReflects="Mức độ tiến bộ hoặc sa sút trung bình sau mỗi buổi học (điểm/buổi)."
            footer={
              <div className="space-y-0.5 text-[10px] font-bold">
                <div className="text-emerald-700">&gt; +0.3: Tăng trưởng mạnh</div>
                <div className="text-cyan-700">+0.1 đến +0.3: Cải thiện</div>
                <div className="text-slate-600">-0.1 đến +0.1: Duy trì</div>
                <div className="text-rose-700">&lt; -0.3: Suy giảm nhanh</div>
              </div>
            }
          >
            <div className="bg-slate-50 p-2.5 rounded-xl space-y-1 font-mono text-[10px]">
              <div className="text-slate-600 font-bold border-b border-slate-200/80 pb-1">Hệ số góc a: y = ax + b</div>
              <div className="flex items-center justify-between text-purple-700 font-extrabold">
                <span>Tốc độ thay đổi:</span>
                <span>{safeEngine.trend_slope > 0 ? `+${trunc1Dec(safeEngine.trend_slope)}` : `${trunc1Dec(safeEngine.trend_slope)}`} đ/buổi</span>
              </div>
            </div>
          </SummaryTooltipCard>
        )}
      </div>

      {/* 5. Performance Index (PI) */}
      <div
        className="relative group p-3 cursor-pointer transition-colors hover:bg-slate-50/80"
        onMouseEnter={() => setActiveTooltip('pi')}
        onMouseLeave={() => setActiveTooltip(null)}
        onClick={() => setActiveTooltip(activeTooltip === 'pi' ? null : 'pi')}
      >
        <div className="flex items-center justify-center gap-1">
          <span className="text-[10px] font-black uppercase text-slate-500 block group-hover:text-blue-600 transition-colors">
            Chỉ Số PI
          </span>
          <Info size={11} className="text-slate-400" />
        </div>
        <span className={`text-base font-black font-mono ${piInfo.color}`}>{format1Dec(pi)} / 100</span>
        <span className={`text-[10px] font-bold block truncate ${piInfo.sub}`}>{piInfo.label}</span>

        {activeTooltip === 'pi' && (
          <SummaryTooltipCard
            title="Chỉ Số Phong Độ PI (Thang 0 - 100)"
            titleColor="text-blue-700"
            align="right"
            onClose={() => setActiveTooltip(null)}
            whatItReflects="Chỉ số phong độ tổng hợp từ 5 yếu tố: EMA gần nhất, đà tiến bộ, độ ổn định, điểm lịch sử và chuyên cần."
            footer={
              <div className="grid grid-cols-2 gap-1 text-[10px] font-bold">
                <span className="text-emerald-700">≥ 90: Xuất Sắc</span>
                <span className="text-blue-700">80 - 89: Giỏi</span>
                <span className="text-cyan-700">65 - 79: Khá</span>
                <span className="text-amber-700">50 - 64: Trung Bình</span>
                <span className="text-orange-700">35 - 49: Yếu</span>
                <span className="text-rose-700">&lt; 35: Kém</span>
              </div>
            }
          >
            <div className="bg-slate-50 p-2.5 rounded-xl space-y-1 text-[10px]">
              <div className="text-slate-600 font-bold border-b border-slate-200/80 pb-1 font-mono">Công thức PI:</div>
              <div className="text-slate-700 font-medium">40% EMA + 25% Đà tiến bộ + 15% Ổn định + 10% Lịch sử + 10% Chuyên cần</div>
            </div>
          </SummaryTooltipCard>
        )}
      </div>

      {/* 6. Overall Rating */}
      <div
        className="relative group p-3 cursor-pointer transition-colors hover:bg-slate-50/80"
        onMouseEnter={() => setActiveTooltip('rating')}
        onMouseLeave={() => setActiveTooltip(null)}
        onClick={() => setActiveTooltip(activeTooltip === 'rating' ? null : 'rating')}
      >
        <div className="flex items-center justify-center gap-1">
          <span className="text-[10px] font-black uppercase text-slate-500 block group-hover:text-blue-600 transition-colors">
            Xếp Loại Chung
          </span>
          <Info size={11} className="text-slate-400" />
        </div>
        <span className={`text-xs font-black flex items-center justify-center gap-1 ${
          safeEngine.rating_label?.includes('Kém') || safeEngine.rating_label?.includes('NGUY CƠ') ? 'text-rose-600 font-extrabold' :
          safeEngine.rating_label?.includes('Yếu') ? 'text-orange-600 font-bold' :
          safeEngine.rating_label?.includes('Trung Bình') ? 'text-amber-600 font-bold' :
          safeEngine.rating_label?.includes('Khá') ? 'text-cyan-600 font-bold' :
          safeEngine.rating_label?.includes('Giỏi') ? 'text-blue-600 font-bold' : 'text-emerald-600 font-bold'
        }`}>
          {safeEngine.rating_label}
        </span>
        <span className="text-[10px] text-slate-500 font-semibold block truncate">Đánh Giá Học Lực</span>

        {activeTooltip === 'rating' && (
          <SummaryTooltipCard
            title="Khuyến Nghị Sư Phạm Nhanh"
            titleColor="text-blue-700"
            align="right"
            onClose={() => setActiveTooltip(null)}
            whatItReflects="Tổng hợp khuyến nghị ngắn hạn từ mô hình phân tích điểm số và chuyên cần."
          >
            <div className="space-y-1.5 text-[10px] text-slate-700 leading-relaxed">
              {safeEngine.recommendations.length > 0 ? (
                safeEngine.recommendations.map((rec: string, i: number) => (
                  <div key={i} className="flex items-start gap-1.5 bg-slate-50 p-2 rounded-xl">
                    <span className="text-blue-600 font-bold shrink-0">›</span>
                    <span>{rec}</span>
                  </div>
                ))
              ) : (
                <div className="bg-slate-50 p-2 rounded-xl">
                  Phong độ học tập đang ổn định. Tiếp tục duy trì nhịp ôn tập đều đặn.
                </div>
              )}
            </div>
          </SummaryTooltipCard>
        )}
      </div>
    </div>
  );
});
