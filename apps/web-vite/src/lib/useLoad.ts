import { useCallback, useEffect, useState } from "react";

type Result<T> = { value?: T; error?: Error };

export function useLoad<T>(load: (signal: AbortSignal) => Promise<T>, delay = 0) {
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<{ load: typeof load; tick: number; result: Result<T> }>();
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      load(controller.signal).then(
        (value) => { if (!controller.signal.aborted) setResult({ load, tick, result: { value } }); },
        (error: Error) => { if (!controller.signal.aborted) setResult({ load, tick, result: { error } }); },
      );
    }, delay);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [load, delay, tick]);

  const current = result?.load === load && result?.tick === tick ? result.result : {};
  return { ...current, reload };
}
