import { useCallback, useEffect, useRef, useState } from "react";
import { cardsService } from "../../../services";

const SECRET_TTL_SECONDS = 60;

/**
 * Sensitive card details and verification codes are fetched only on a button
 * press and kept in component state (never TanStack Query, localStorage or
 * sessionStorage). They disappear after 60 seconds or on unmount.
 */
export function useCardSecrets<T>(fetchSecret: () => Promise<T>) {
  const [value, setValue] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const expiresAt = useRef(0);
  const requestId = useRef(0);

  const clear = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    expiresAt.current = 0;
    setValue(null);
    setSecondsLeft(0);
  }, []);

  const load = useCallback(async () => {
    clear();
    const id = ++requestId.current;
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetchSecret();
      if (requestId.current !== id) return;
      setValue(result);
      const deadline = Date.now() + SECRET_TTL_SECONDS * 1000;
      expiresAt.current = deadline;
      setSecondsLeft(SECRET_TTL_SECONDS);
      timer.current = setInterval(() => {
        const remaining = Math.max(0, Math.ceil((expiresAt.current - Date.now()) / 1000));
        setSecondsLeft(remaining);
        if (remaining === 0) clear();
      }, 1000);
    } catch (cause) {
      if (requestId.current === id) setError(cause);
    } finally {
      if (requestId.current === id) setIsLoading(false);
    }
  }, [clear, fetchSecret]);

  useEffect(() => () => clear(), [clear]);

  return { value, isLoading, error, secondsLeft, load, clear };
}

/** Button-press-only reveal; local component state, auto-cleared after 60 s. */
export function useCardReveal(cardId: string) {
  return useCardSecrets(() => cardsService.reveal(cardId));
}

/** Button-press-only verification codes; local component state, auto-cleared after 60 s. */
export function useCardCodes(cardId: string) {
  return useCardSecrets(() => cardsService.getCodes(cardId));
}
