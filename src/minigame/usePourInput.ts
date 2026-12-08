import { useEffect, useCallback } from 'react';

interface UsePourInputOptions {
  enabled: boolean;
  canSubmit: boolean;
  onPourStart: () => void;
  onPourStop: () => void;
  onSubmit: () => void;
}

/**
 * Separated input handling hook for hold-to-pour (pointer + Spacebar)
 * and manual commit (Enter key / button).
 */
export function usePourInput({
  enabled,
  canSubmit,
  onPourStart,
  onPourStop,
  onSubmit,
}: UsePourInputOptions) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
        onPourStart();
      } else if (e.code === 'Enter' && canSubmit) {
        e.preventDefault();
        onSubmit();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        onPourStop();
      }
    };

    const handleBlur = () => {
      onPourStop();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [enabled, canSubmit, onPourStart, onPourStop, onSubmit]);

  const pointerHandlers = {
    onPointerDown: useCallback(
      (e: React.PointerEvent) => {
        if (!enabled) return;
        e.preventDefault();
        onPourStart();
      },
      [enabled, onPourStart]
    ),
    onPointerUp: useCallback(() => {
      onPourStop();
    }, [onPourStop]),
    onPointerLeave: useCallback(() => {
      onPourStop();
    }, [onPourStop]),
    onPointerCancel: useCallback(() => {
      onPourStop();
    }, [onPourStop]),
  };

  return { pointerHandlers };
}
