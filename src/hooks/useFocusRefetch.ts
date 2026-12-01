import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

/**
 * Triggers a data refresh whenever an already-mounted screen regains focus
 * (e.g. switching bottom tabs or navigating back in a stack), while skipping
 * the initial mount so `useQuery`'s own mount fetch is not duplicated.
 */
export function useFocusRefetch(onFocus: () => void, enabled = true) {
  const callbackRef = useRef(onFocus);
  const enabledRef = useRef(enabled);
  const hasMountedFocusRef = useRef(false);

  useEffect(() => {
    callbackRef.current = onFocus;
    enabledRef.current = enabled;
  }, [onFocus, enabled]);

  useFocusEffect(
    useCallback(() => {
      if (!hasMountedFocusRef.current) {
        hasMountedFocusRef.current = true;
        return;
      }
      if (enabledRef.current) {
        callbackRef.current();
      }
    }, []),
  );
}
