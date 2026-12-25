import React, { useState, useEffect } from 'react';
import { List, Calendar, ZoomIn, ZoomOut } from 'lucide-react';
import { api } from '../../api';
import { showToast } from '../../components/Toast';
import { CustomSelect } from '../../components/CustomSelect';
import { Button } from '../../components/button';
import { PageHeader } from '../../components/layout';
import { ScheduleDatePicker } from './components/ScheduleDatePicker';
import { DataTable } from '../../components/DataTable';
import { getLocalDateStr } from '../../utils';
import { appendClassToFilename } from '../../utils/excelTheme';
import { registerGoogleHolidays } from '../../utils/vietnamHolidays';
import { ClassSession, getSessionColor, getDynamicSessionInfo } from './types';
import { getDeterministicClassColor } from '../../theme';
import { SessionModal } from './components/SessionModal';
import { ScheduleCalendarView } from './components/ScheduleCalendarView';
import { useScheduleColumns } from './hooks/useScheduleColumns';
import { useScheduleActions } from './hooks/useScheduleActions';
import { useScheduleCalendar } from './hooks/useScheduleCalendar';
import { dataCache } from '../../utils/dataCache';
import { computeMonthsToFetch, filterInScopeSessions, CustomDateRange } from './scheduleScopeHelper';

export default function SchedulePage() {
  const [loading, setLoading] = useState(true);
  const {
    viewMode, handleChangeViewMode, selectedMonth, setSelectedMonth,
    weekStart, setWeekStart, setWeekStartToday, today, yr, mo,
    daysInMonth, startOff, totalCells, weekDays, changeWeek,
  } = useScheduleCalendar();
  const [scheduleScope, setScheduleScope] = useState<'all' | 'week'>('week');
  const [customRange, setCustomRange] = useState<CustomDateRange | null>(null);
  const [selectedWeekStarts, setSelectedWeekStarts] = useState<string[]>(() => [
    getLocalDateStr(weekStart),
  ]);

  useEffect(() => {
    const wsStr = getLocalDateStr(weekStart);
    setSelectedWeekStarts((prev) => {
      if (prev.length <= 1) return [wsStr];
      return prev;
    });
    setCustomRange(null);
  }, [weekStart]);

  const cachedClasses = dataCache.get<any[]>('/api/classes?search=')?.data;
  const [classesList, setClassesList] = useState<any[]>(() => cachedClasses || []);
  const [classFilter, setClassFilter] = useState('');
  const [sessions, setSessions] = useState<ClassSession[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClassSession | null>(null);
  const [mode, setMode] = useState<'recurring' | 'temporary'>('recurring');
  const [color, setColor] = useState('#2563eb');
  const [form, setForm] = useState<Partial<ClassSession>>({
    class_id: undefined,
    date: getLocalDateStr(),
    start_time: '18:00',
    duration: 90,
    status: 'Sắp diễn ra',
    notes: '',
  });

  const [hourHeight, setHourHeight] = useState(70);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const handleZoomIn = () => setHourHeight((prev) => Math.min(140, prev + 10));
  const handleZoomOut = () => setHourHeight((prev) => Math.max(45, prev - 10));
  const handleResetZoom = () => setHourHeight(70);

  const loadData = async (silent?: boolean | any) => {
    const isSilent = silent === true;
    if (!isSilent) setLoading(true);
    try {
      const targetClassId = classFilter ? Number(classFilter) : 0;
      const monthsToFetch = computeMonthsToFetch(scheduleScope, selectedMonth, selectedWeekStarts, customRange);

      const [cls, ...sessionArrays] = await Promise.all([
        api.getClasses().catch(() => []),
        ...monthsToFetch.map((m) => api.getClassSessions(targetClassId, m).catch(() => [])),
      ]);
      setClassesList(cls);

      const sessionMap = new Map<string, any>();
      sessionArrays.flat().forEach((s: any) => {
        if (s?.id && s?.class_id && s?.date) {
          const key = `${s.class_id}_${s.date}`;
          const existing = sessionMap.get(key);
          if (!existing || (existing.id < 0 && s.id > 0) || (s.id > existing.id)) {
            sessionMap.set(key, s);
          }
        }
      });
      const rawSessions = Array.from(sessionMap.values());
      const inScope = filterInScopeSessions(rawSessions, scheduleScope, selectedMonth, selectedWeekStarts, customRange);

      const all: ClassSession[] = inScope.map((s: any) => {
        const matchedClass = cls.find((c: any) => c.id === s.class_id);
        const resolvedColor = matchedClass
          ? getDeterministicClassColor(matchedClass.id, matchedClass.color, matchedClass.notes)
          : getDeterministicClassColor(s.class_id);
        return {
          ...s,
          color: resolvedColor,
          class_name: s.class_name || matchedClass?.class_name || '',
          teacher_name: s.teacher_name || matchedClass?.teacher_name || '',
          room: s.room || matchedClass?.room || '',
          student_count: s.student_count !== undefined ? s.student_count : (matchedClass?.student_count || 0),
        };
      });
      all.sort((a, b) => (a.date + a.start_time).localeCompare(b.date + b.start_time));
      setSessions(all);

      // Auto-sync Vietnam holidays for active visible years (Google Calendar iCal + Nager.Date fallback)
      const yearsToSync = new Set<number>();
      const [yearStr] = selectedMonth.split('-');
      const primaryYear = parseInt(yearStr, 10) || new Date().getFullYear();
      yearsToSync.add(primaryYear);
      yearsToSync.add(new Date().getFullYear());
      if (customRange?.startStr) yearsToSync.add(parseInt(customRange.startStr.slice(0, 4), 10));
      if (customRange?.endStr) yearsToSync.add(parseInt(customRange.endStr.slice(0, 4), 10));
      yearsToSync.forEach((yrNum) => {
        if (!Number.isFinite(yrNum)) return;
        api.getHolidays(yrNum, true).then((holidays: any[]) => {
          if (holidays && Array.isArray(holidays)) {
            registerGoogleHolidays(holidays);
          }
        }).catch(() => {});
      });
    } catch (e: any) {
      if (!isSilent) showToast('Không thể tải lịch học: ' + e.message, 'error');
    } finally {
      if (!isSilent) setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const h = () => loadData(true);
    window.addEventListener('data-changed', h);
    return () => window.removeEventListener('data-changed', h);
  }, [selectedMonth, classFilter, scheduleScope, selectedWeekStarts.join(','), customRange?.startStr, customRange?.endStr]);

  const { save, del } = useScheduleActions({
    classesList,
    sessions,
    selectedMonth,
    daysInMonth,
    yr,
    mo,
    loadData,
    form,
    color,
    editing,
    mode,
    setModalOpen,
    setForm,
  });

  const openAdd = (dateStr?: string) => {
    setEditing(null);
    setMode(dateStr ? 'temporary' : 'recurring');
    const selectedCid = (classFilter && Number(classFilter) > 0) ? Number(classFilter) : (classesList[0]?.id || 1);
    const targetCls = classesList.find((c) => c.id === selectedCid) || classesList[0];
    const initialColor = getDeterministicClassColor(selectedCid, targetCls?.color, targetCls?.notes);
    setColor(initialColor);
    const dStr = dateStr || today;
    setForm({
      class_id: selectedCid,
      date: dStr,
      start_time: '18:00',
      duration: 90,
      status: 'Sắp diễn ra',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (sess: ClassSession) => {
    setEditing(sess);
    setMode('temporary');
    setColor(getSessionColor(sess));
    setForm({ ...sess });
    setModalOpen(true);
  };

  const total = sessions.length;
  const done = sessions.filter((s) => getDynamicSessionInfo(s).status === 'Đã học').length;
  const upcoming = sessions.filter((s) => getDynamicSessionInfo(s).status === 'Sắp diễn ra').length;
  const off = sessions.filter((s) => getDynamicSessionInfo(s).status === 'Nghỉ').length;

  const sessionColumns = useScheduleColumns(openEdit);

  return (
    <div className="h-full flex flex-col p-4 sm:p-6 pb-28 sm:pb-6 gap-5 overflow-y-auto bg-[#f1f5f9] text-slate-900 select-none font-sans">
      <PageHeader
        title="Lịch Học"
        meta={
          <>
            <span className="px-2.5 py-0.5 rounded-full bg-white text-slate-700 text-xs font-bold shadow-2xs tabular-nums">
              Tổng {total} ca
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold tabular-nums">
              Đã học: {done}
            </span>
            {upcoming > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-bold tabular-nums">
                Sắp tới: {upcoming}
              </span>
            )}
            {off > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-bold tabular-nums">
                Nghỉ: {off}
              </span>
            )}
          </>
        }
        actions={
          <Button variant="primary" size="md" type="button" onClick={() => openAdd()}>
            Thêm Lịch Học
          </Button>
        }
      />

      {/* UNIFIED BORDERLESS CONTAINER: Integrated Toolbar + Calendar / List */}
      <div className="bg-white border-0 rounded-2xl overflow-hidden shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.04)] flex-1 min-h-0 select-none flex flex-col">
        {/* Integrated Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border-b border-slate-100 px-4 py-2.5 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Datepicker */}
            <ScheduleDatePicker
              selectedMonth={selectedMonth}
              onSelectMonth={(mStr) => {
                setSelectedMonth(mStr);
                setCustomRange(null);
              }}
              scope={scheduleScope}
              onSelectScope={setScheduleScope}
              weekStart={weekStart}
              onSelectWeekStart={setWeekStart}
              today={today}
              selectedWeekStarts={selectedWeekStarts}
              onSelectWeekStarts={setSelectedWeekStarts}
              customRange={customRange}
              onSelectCustomRange={setCustomRange}
            />

            <CustomSelect
              flat
              value={classFilter}
              onChange={(val) => setClassFilter(val)}
              options={[
                { value: '', label: 'Tất cả lớp học' },
                ...classesList.map((c) => ({ value: String(c.id), label: c.class_name })),
              ]}
              className="w-36 sm:w-44"
              triggerClassName="h-8 py-1.5"
            />
          </div>

          <div className="flex items-center gap-1 relative">
            {viewMode === 'week' && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setZoomMenuOpen((v) => !v)}
                  className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg bg-transparent hover:bg-slate-100 text-slate-600 hover:text-slate-900 text-xs font-mono font-bold border-0 shadow-none transition cursor-pointer"
                  title="Tỷ lệ hiển thị giờ"
                >
                  {Math.round((hourHeight / 70) * 100)}%
                </button>
                {zoomMenuOpen && (
                  <div className="absolute right-0 top-full mt-1.5 z-40 bg-white rounded-xl p-1.5 shadow-xl border border-slate-200 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleZoomOut}
                      disabled={hourHeight <= 45}
                      className="p-1.5 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer border-0"
                      title="Thu nhỏ"
                    >
                      <ZoomOut size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={handleResetZoom}
                      className="px-2 py-1 text-[11px] font-mono font-bold text-slate-700 hover:text-blue-600 cursor-pointer border-0 bg-transparent"
                      title="Đặt lại 100%"
                    >
                      {Math.round((hourHeight / 70) * 100)}%
                    </button>
                    <button
                      type="button"
                      onClick={handleZoomIn}
                      disabled={hourHeight >= 140}
                      className="p-1.5 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer border-0"
                      title="Phóng to"
                    >
                      <ZoomIn size={13} />
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => handleChangeViewMode(viewMode === 'week' ? 'list' : 'week')}
              title={viewMode === 'week' ? 'Chuyển sang chế độ danh sách' : 'Chuyển sang chế độ lịch tuần'}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-transparent hover:bg-slate-100 text-slate-700 hover:text-slate-900 text-xs font-bold border-0 shadow-none transition cursor-pointer"
            >
              {viewMode === 'week' ? <List size={14} /> : <Calendar size={14} />}
              <span>{viewMode === 'week' ? 'Danh Sách' : 'Lịch Tuần'}</span>
            </button>
          </div>
        </div>

        {/* WEEK / MONTH TIMELINE VIEW */}
        {viewMode === 'week' && (
          <ScheduleCalendarView
            scope={scheduleScope}
            viewMode="week"
            selectedMonth={selectedMonth}
            totalCells={totalCells}
            startOff={startOff}
            daysInMonth={daysInMonth}
            yr={yr}
            mo={mo}
            today={today}
            sessions={sessions}
            weekDays={weekDays}
            selectedWeekStarts={selectedWeekStarts}
            customRange={customRange}
            changeWeek={(dir) => {
              setCustomRange(null);
              changeWeek(dir);
            }}
            setWeekStartToday={() => {
              setCustomRange(null);
              setWeekStartToday();
            }}
            openAdd={openAdd}
            openEdit={openEdit}
            hourHeight={hourHeight}
            setHourHeight={setHourHeight}
            hideToolbar={true}
          />
        )}

        {/* LIST VIEW */}
        {viewMode === 'list' && (
          <div className="flex flex-col flex-1 min-h-0 overflow-auto">
            <DataTable
              tableId="schedule-table"
              exportFilename={appendClassToFilename(
                'Lịch Học',
                classFilter ? classesList.find((c) => String(c.id) === String(classFilter))?.class_name : undefined
              )}
              data={sessions}
              columns={sessionColumns}
              loading={loading}
              loadingMessage="Đang tải lịch học..."
              emptyMessage="Không có buổi học nào."
              pageSize={20}
              borderless={true}
            />
          </div>
        )}

      </div>

      {/* MODAL */}
      <SessionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
        form={form}
        setForm={setForm}
        mode={mode}
        setMode={setMode}
        color={color}
        setColor={setColor}
        classesList={classesList}
        selectedMonth={selectedMonth}
        onSave={save}
        onDelete={del}
        sessions={sessions}
        setEditing={setEditing}
      />
    </div>
  );
}
