export interface DesktopInputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  jump: boolean;
}

export function createDesktopInputState(): DesktopInputState {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    jump: false,
  };
}

/**
 * Attaches keyboard and window-focus listeners that mutate `input` without React re-renders.
 * Returns a cleanup function.
 */
export function bindDesktopControls(input: DesktopInputState): () => void {
  const clearAll = () => {
    input.up = false;
    input.down = false;
    input.left = false;
    input.right = false;
    input.sprint = false;
    input.jump = false;
  };

  const setKey = (code: string, pressed: boolean): boolean => {
    switch (code) {
      case 'KeyW':
      case 'ArrowUp':
        input.up = pressed;
        return true;
      case 'KeyS':
      case 'ArrowDown':
        input.down = pressed;
        return true;
      case 'KeyA':
      case 'ArrowLeft':
        input.left = pressed;
        return true;
      case 'KeyD':
      case 'ArrowRight':
        input.right = pressed;
        return true;
      case 'ShiftLeft':
      case 'ShiftRight':
        input.sprint = pressed;
        return true;
      case 'Space':
        input.jump = pressed;
        return true;
      default:
        return false;
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (setKey(e.code, true) && e.code.startsWith('Arrow')) {
      e.preventDefault();
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    setKey(e.code, false);
  };

  const onVisibilityChange = () => {
    if (document.hidden) clearAll();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearAll);
  document.addEventListener('visibilitychange', onVisibilityChange);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', clearAll);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
