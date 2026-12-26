export function resolveNextLinearIndex(
  currentIndex: number,
  length: number,
  reverse: boolean
): number {
  if (length <= 0) return -1;
  if (currentIndex < 0 || currentIndex >= length) return reverse ? length - 1 : 0;
  return reverse
    ? currentIndex > 0
      ? currentIndex - 1
      : length - 1
    : currentIndex < length - 1
    ? currentIndex + 1
    : 0;
}

export function isScoreInputVisible(el: HTMLInputElement | null | undefined): boolean {
  if (!el || !el.isConnected || el.disabled) return false;
  if (typeof window === 'undefined') return true;
  let node: HTMLElement | null = el;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    node = node.parentElement;
  }
  return true;
}

let pendingFocusRaf: number | null = null;

export function focusScoreInput(target: HTMLInputElement | null | undefined): void {
  if (!target) return;
  if (pendingFocusRaf !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(pendingFocusRaf);
    pendingFocusRaf = null;
  }

  target.focus();
  if (target.value && target.value.trim().length > 0) {
    target.select();
  } else {
    try {
      target.setSelectionRange(0, 0);
    } catch {
      // Ignore selection errors on unsupported input types
    }
  }

  if (typeof requestAnimationFrame === 'function') {
    pendingFocusRaf = requestAnimationFrame(() => {
      pendingFocusRaf = null;
      const active = document.activeElement;
      const focusDropped = !active || active === document.body || active === document.documentElement;
      if (focusDropped && target.isConnected && isScoreInputVisible(target)) {
        target.focus();
        if (target.value && target.value.trim().length > 0) {
          target.select();
        }
      }
    });
  }
}

function getScopedInputs(currentInput: HTMLInputElement, field?: string): HTMLInputElement[] {
  const mobileRoot = currentInput.closest<HTMLElement>('[data-mobile-matrix="true"]');
  const desktopRoot = currentInput.closest<HTMLElement>('[data-desktop-attendance="true"]');
  const root: ParentNode = mobileRoot || desktopRoot || document;
  const fieldSelector = field ? `[data-score-field="${field}"]` : '';
  const raw = Array.from(
    root.querySelectorAll<HTMLInputElement>(`input[data-score-input="true"]${fieldSelector}:not([disabled])`)
  );
  const visible = raw.filter(isScoreInputVisible);
  return visible.length > 0 ? visible : raw;
}

/**
 * Student-first navigation:
 * - Mobile transposed matrix: move vertically down the same student's score fields first, then next student.
 * - Desktop standard table: move left-to-right across the student's visible score columns, then next student.
 */
export function navigateScoreInputs(currentInput: HTMLInputElement, reverse: boolean): void {
  const mobileRoot = currentInput.closest<HTMLElement>('[data-mobile-matrix="true"]');
  if (mobileRoot) {
    const currentStudentId = currentInput.getAttribute('data-student-id');
    const studentInputs = Array.from(
      mobileRoot.querySelectorAll<HTMLInputElement>(
        `input[data-score-input="true"][data-student-id="${currentStudentId}"]:not([disabled])`
      )
    );
    const currentIndex = studentInputs.indexOf(currentInput);
    if (currentIndex !== -1) {
      if (!reverse && currentIndex < studentInputs.length - 1) {
        focusScoreInput(studentInputs[currentIndex + 1]);
        return;
      }
      if (reverse && currentIndex > 0) {
        focusScoreInput(studentInputs[currentIndex - 1]);
        return;
      }
    }

    const allStudentIds = Array.from(
      new Set(
        Array.from(mobileRoot.querySelectorAll<HTMLInputElement>('input[data-score-input="true"]:not([disabled])'))
          .map((el) => el.getAttribute('data-student-id'))
          .filter(Boolean)
      )
    );
    const sIdx = allStudentIds.indexOf(currentStudentId);
    if (sIdx !== -1 && allStudentIds.length > 0) {
      const nextSIdx = resolveNextLinearIndex(sIdx, allStudentIds.length, reverse);
      const nextId = allStudentIds[nextSIdx];
      const nextStudentInputs = Array.from(
        mobileRoot.querySelectorAll<HTMLInputElement>(
          `input[data-score-input="true"][data-student-id="${nextId}"]:not([disabled])`
        )
      );
      if (nextStudentInputs.length > 0) {
        focusScoreInput(reverse ? nextStudentInputs[nextStudentInputs.length - 1] : nextStudentInputs[0]);
      }
    }
    return;
  }

  const allScoreInputs = getScopedInputs(currentInput);
  if (allScoreInputs.length === 0) return;

  const currentIndex = allScoreInputs.indexOf(currentInput);
  const nextIndex = resolveNextLinearIndex(currentIndex, allScoreInputs.length, reverse);
  if (nextIndex !== -1) {
    focusScoreInput(allScoreInputs[nextIndex]);
  }
}

/**
 * Same-metric navigation:
 * - Desktop: move vertically down/up the same score column.
 * - Mobile transposed matrix: move horizontally to next/previous student on the same metric row.
 */
export function navigateSameFieldScoreInputs(
  currentInput: HTMLInputElement,
  field: string,
  delta: number
): void {
  const columnInputs = getScopedInputs(currentInput, field);
  if (columnInputs.length === 0) return;

  const currentIndex = columnInputs.indexOf(currentInput);
  const targetIndex = resolveNextLinearIndex(currentIndex, columnInputs.length, delta < 0);
  if (targetIndex !== -1) {
    focusScoreInput(columnInputs[targetIndex]);
  }
}
