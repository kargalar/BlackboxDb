import { useCallback, useEffect, useRef, useState } from 'react';

interface ProfileResource<T> {
  status: 'idle' | 'loading' | 'ready' | 'error';
  data?: T;
}

/** Keeps a successful or empty response while switching between tabs on a profile. */
export function useProfileResource<T>(load: () => Promise<T>, enabled = true) {
  const [resource, setResource] = useState<ProfileResource<T>>({ status: 'idle' });
  const latestRequest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latestRequest.current;
    setResource((previous) => ({ ...previous, status: 'loading' }));
    try {
      const data = await load();
      if (request === latestRequest.current) setResource({ status: 'ready', data });
    } catch {
      if (request === latestRequest.current) {
        setResource((previous) => ({ ...previous, status: 'error' }));
      }
    }
  }, [load]);

  useEffect(() => {
    if (!enabled || resource.status !== 'idle') return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled && latestRequest.current === 0) void reload();
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, resource.status, reload]);

  const update = useCallback((transform: (data: T) => T) => {
    setResource((previous) =>
      previous.data === undefined ? previous : { ...previous, data: transform(previous.data) }
    );
  }, []);

  return { ...resource, reload, update };
}
