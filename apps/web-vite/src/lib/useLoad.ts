
import { useEffect, useState } from "react";

type Result<T> = { value?: T; error?: Error };

export function useLoad<T>(load: (signal: AbortSignal) => Promise<T>, delay = 0) {
  const [result, setResult] = useState<{ load: typeof load; result: Result<T> }>();
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      load(controller.signal).then(
        (value) => { if (!controller.signal.aborted) setResult({ load, result: { value } }); },
        (error: Error) => { if (!controller.signal.aborted) setResult({ load, result: { error } }); },
      );
    }, delay);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [load, delay]);
  return result?.load === load ? result.result : {};
}
