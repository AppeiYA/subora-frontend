/**
 * Open card order ID saved per user in localStorage.
 * A reload resumes polling for the same user; another user never sees it.
 */

const PREFIX = "subora.open_order_id:";

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function openOrderKey(userId: string): string {
  return `${PREFIX}${userId}`;
}

export function readOpenOrderId(userId: string): string | null {
  try {
    return storage()?.getItem(openOrderKey(userId)) ?? null;
  } catch {
    return null;
  }
}

export function saveOpenOrderId(userId: string, id: string): void {
  try {
    storage()?.setItem(openOrderKey(userId), id);
  } catch {
    // Storage may be unavailable; polling still works for this page load.
  }
}

export function clearOpenOrderId(userId: string): void {
  try {
    storage()?.removeItem(openOrderKey(userId));
  } catch {
    // Ignore unavailable storage.
  }
}

/** Removes every saved open order ID (used when the session ends). */
export function clearAllOpenOrderIds(): void {
  const store = storage();
  if (!store) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (key?.startsWith(PREFIX)) keys.push(key);
    }
    keys.forEach((key) => store.removeItem(key));
  } catch {
    // Ignore unavailable storage.
  }
}
