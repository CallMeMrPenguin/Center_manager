import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { format1Dec } from '../../../utils';
import {
  isScoreInputVisible,
  navigateScoreInputs,
  navigateSameFieldScoreInputs,
} from '../utils/scoreInputNavigation';

interface CheckScoreInputProps {
  rec: any;
  rowIndex?: number;
  field: 'check_1' | 'check_2' | 'homework' | 'homework_2' | 'mock_test';
  onUpdateRecord: (studentId: number, field: string, value: any, immediate?: boolean) => void;
  parseAndFormatScore: (val: any) => string;
}

export const CheckScoreInput: React.FC<CheckScoreInputProps> = React.memo(({
  rec,
  rowIndex = 0,
  field,
  onUpdateRecord,
  parseAndFormatScore,
}) => {
  const initialPropVal = rec[field] !== null && rec[field] !== undefined ? String(rec[field]) : '';
  const [val, setVal] = useState<string>(initialPropVal);
  const isFocusedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastCommittedRef = useRef<string>(initialPropVal);
  const preFocusValRef = useRef<string>(initialPropVal);
  const skipNextBlurCommitRef = useRef(false);

  useEffect(() => {
    const propVal = rec[field] !== null && rec[field] !== undefined ? String(rec[field]) : '';
    if (!isFocusedRef.current) {
      setVal(propVal);
      lastCommittedRef.current = propVal;
      preFocusValRef.current = propVal;
    }
  }, [rec[field], rec.student_id]);

  useLayoutEffect(() => {
    const active = (window as any).__activeScoreField;
    if (!active || active.studentId !== rec.student_id || active.field !== field) return;
    if (
      inputRef.current &&
      isScoreInputVisible(inputRef.current) &&
      document.activeElement !== inputRef.current
    ) {
      isFocusedRef.current = true;
      inputRef.current.focus({ preventScroll: true });
      const caret = active?.caret ?? inputRef.current.value.length;
      try {
        inputRef.current.setSelectionRange(caret, caret);
      } catch {}
    }
  }, [rec.student_id, field, rec[field]]);

  const commitValue = useCallback((rawVal: string, immediate = true) => {
    let cleanVal = rawVal;
    if (cleanVal.startsWith('0') && !cleanVal.includes('.') && cleanVal.length >= 2 && cleanVal !== '00') {
      cleanVal = `0.${cleanVal.slice(1)}`;
    }
    const formatted = parseAndFormatScore(cleanVal);
    setVal(formatted);
    lastCommittedRef.current = formatted;
    preFocusValRef.current = formatted;
    onUpdateRecord(rec.student_id, field, formatted, immediate);
  }, [field, onUpdateRecord, parseAndFormatScore, rec.student_id]);

  const commitAndNavigate = (input: HTMLInputElement, navigate: () => void) => {
    skipNextBlurCommitRef.current = true;
    commitValue(input.value, true);
    navigate();
    if (document.activeElement === input) {
      skipNextBlurCommitRef.current = false;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const isMobileMatrix = Boolean(input.closest('[data-mobile-matrix="true"]'));

    // 1. Tab & Enter: Student-first navigation (left-to-right on desktop, top-to-bottom per student on mobile)
    if (e.key === 'Tab' || e.key === 'Enter') {
      e.preventDefault();
      commitAndNavigate(input, () => navigateScoreInputs(input, e.shiftKey));
      return;
    }

    // 2. ArrowDown / ArrowUp: Vertical same-column on desktop; student-first metric traversal on mobile
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      commitAndNavigate(input, () =>
        isMobileMatrix ? navigateScoreInputs(input, false) : navigateSameFieldScoreInputs(input, field, 1)
      );
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      commitAndNavigate(input, () =>
        isMobileMatrix ? navigateScoreInputs(input, true) : navigateSameFieldScoreInputs(input, field, -1)
      );
      return;
    }

    // 3. Escape: Revert edits to pre-focus value
    if (e.key === 'Escape') {
      e.preventDefault();
      const revertVal = preFocusValRef.current;
      setVal(revertVal);
      lastCommittedRef.current = revertVal;
      onUpdateRecord(rec.student_id, field, revertVal, true);
      return;
    }

    // 4. ArrowRight at end of text/selection or empty -> Move to next score input
    if (e.key === 'ArrowRight') {
      const isAtEnd = input.selectionStart === input.value.length && input.selectionEnd === input.value.length;
      const isAllSelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
      if (isAtEnd || isAllSelected || input.value === '') {
        e.preventDefault();
        commitAndNavigate(input, () =>
          isMobileMatrix ? navigateSameFieldScoreInputs(input, field, 1) : navigateScoreInputs(input, false)
        );
      }
      return;
    }

    // 5. ArrowLeft at start of text/selection or empty -> Move to previous score input
    if (e.key === 'ArrowLeft') {
      const isAtStart = input.selectionStart === 0 && input.selectionEnd === 0;
      const isAllSelected = input.selectionStart === 0 && input.selectionEnd === input.value.length;
      if (isAtStart || isAllSelected || input.value === '') {
        e.preventDefault();
        commitAndNavigate(input, () =>
          isMobileMatrix ? navigateSameFieldScoreInputs(input, field, -1) : navigateScoreInputs(input, true)
        );
      }
    }
  };

  // Resolve corresponding predicted score for this cell
  let rawPred: any = null;
  if (field === 'check_1') {
    rawPred = rec.pred_check_1 ?? rec.pred_c1;
  } else if (field === 'check_2') {
    rawPred = rec.pred_check_2 ?? rec.pred_c2;
  } else if (field === 'homework') {
    rawPred = rec.pred_homework ?? rec.pred_hw;
  } else if (field === 'mock_test') {
    rawPred = rec.pred_mock_test ?? rec.pred_mt;
  }

  const hasPred =
    rawPred !== null &&
    rawPred !== undefined &&
    rawPred !== '' &&
    !isNaN(Number(rawPred)) &&
    Number(rawPred) > 0;
  const formattedPred = hasPred ? format1Dec(rawPred) : null;

  return (
    <div className="flex flex-col items-center justify-center py-1">
      <input
        ref={inputRef}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        data-score-input="true"
        data-student-id={rec.student_id}
        data-score-field={field}
        data-row-index={rowIndex}
        value={val}
        onChange={(e) => {
          skipNextBlurCommitRef.current = false;
          let raw = e.target.value.replace(/[^0-9.,]/g, '');
          if (raw.startsWith('0') && !raw.includes('.') && raw.length >= 2 && raw !== '00') {
            raw = `0.${raw.slice(1)}`;
          }
          setVal(raw);
          const parsed = parseAndFormatScore(raw);
          if ((window as any).__activeScoreField) {
            (window as any).__activeScoreField.caret = e.target.selectionStart ?? raw.length;
          }
          onUpdateRecord(rec.student_id, field, parsed !== '' ? parsed : raw, false);
        }}
        onFocus={(e) => {
          isFocusedRef.current = true;
          skipNextBlurCommitRef.current = false;
          preFocusValRef.current = e.currentTarget.value;
          (window as any).__activeScoreField = {
            studentId: rec.student_id,
            field,
            caret: e.currentTarget.selectionStart ?? e.currentTarget.value.length,
          };
          if (e.currentTarget.value && e.currentTarget.value.trim().length > 0) {
            e.currentTarget.select();
          } else {
            e.currentTarget.setSelectionRange(0, 0);
          }
        }}
        onBlur={(e) => {
          const related = e.relatedTarget as HTMLElement | null;
          const isAnotherScoreInput = related?.getAttribute('data-score-input') === 'true';
          if (isAnotherScoreInput) {
            isFocusedRef.current = false;
          } else {
            setTimeout(() => {
              if (document.activeElement !== inputRef.current) {
                isFocusedRef.current = false;
                if (
                  (window as any).__activeScoreField?.studentId === rec.student_id &&
                  (window as any).__activeScoreField?.field === field
                ) {
                  (window as any).__activeScoreField = null;
                }
              }
            }, 80);
          }
          if (skipNextBlurCommitRef.current) {
            skipNextBlurCommitRef.current = false;
            return;
          }
          commitValue(e.target.value, true);
        }}
        onKeyDown={handleKeyDown}
        placeholder="0-10"
        className="w-20 bg-slate-100 dark:bg-[#161a29] border-0 rounded-lg px-2 py-1 text-slate-900 dark:text-white font-extrabold text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-center transition selection:bg-blue-600 selection:text-white caret-slate-900 dark:caret-white shadow-xs focus:shadow-sm"
      />

      {/* Prediction indicator below input */}
      <div className="mt-1 h-4 flex items-center justify-center">
        {formattedPred && hasPred ? (() => {
          const num = Number(rawPred);
          const theme =
            num >= 8.0
              ? 'text-emerald-800 dark:text-emerald-300 bg-emerald-500/20 hover:bg-emerald-500/30'
              : num >= 6.5
              ? 'text-cyan-800 dark:text-cyan-300 bg-cyan-500/20 hover:bg-cyan-500/30'
              : num >= 5.0
              ? 'text-amber-800 dark:text-amber-300 bg-amber-500/20 hover:bg-amber-500/30'
              : 'text-rose-800 dark:text-rose-300 bg-rose-500/20 hover:bg-rose-500/30';

          return (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => {
                setVal(formattedPred);
                commitValue(formattedPred, true);
              }}
              title={`Điểm dự đoán: ${formattedPred} (Nhấn để áp dụng)`}
              className={`px-1.5 py-0.2 rounded font-mono font-black text-[11px] transition cursor-pointer active:scale-95 select-none border-0 shadow-2xs ${theme}`}
            >
              {formattedPred}
            </button>
          );
        })() : (
          <span className="text-[10px] text-slate-600 font-mono select-none" title="Chưa có dữ liệu dự đoán">
            -
          </span>
        )}
      </div>
    </div>
  );
});

CheckScoreInput.displayName = 'CheckScoreInput';
