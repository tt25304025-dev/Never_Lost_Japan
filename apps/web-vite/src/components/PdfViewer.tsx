import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minus, Plus } from "lucide-react";
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { Loading } from "./PageFrame";

GlobalWorkerOptions.workerSrc = worker;
const minZoom = 0.5;
const maxZoom = 2.5;

export default function PdfViewer({
  source,
  initialPage = 1,
  onPageChange,
  onRenderError,
}: {
  source: string;
  initialPage?: number;
  onPageChange?: (page: number) => void;
  onRenderError?: () => void;
}) {
  const [pdf, setPdf] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(Math.max(1, initialPage));
  const [jump, setJump] = useState("");
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(true);
  const [width, setWidth] = useState(0);
  const [error, setError] = useState("");
  const [readyPage, setReadyPage] = useState(0);
  const [fullscreenError, setFullscreenError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const reader = useRef<HTMLElement>(null);

  useEffect(() => {
    const loading = getDocument({ url: source, enableXfa: false });
    let active = true;
    loading.promise.then(
      (document) => {
        if (!active) return;
        setPdf(document);
        setPage((prev) => Math.min(Math.max(1, prev), document.numPages));
      },
      () => {
        if (!active) return;
        setError("This PDF could not be opened. It may be damaged or unavailable.");
        onRenderError?.();
      },
    );
    return () => {
      active = false;
      void loading.destroy().catch(() => {});
    };
  }, [source, onRenderError, retryToken]);

  useEffect(() => {
    const panel = viewport.current;
    if (!panel) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.floor(entry.contentRect.width)),
    );
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!pdf || !width) return;
    let cancelled = false;
    let cancel: (() => void) | undefined;
    pdf
      .getPage(page)
      .then(async (data) => {
        const target = canvas.current;
        if (!target || cancelled) return;
        const base = data.getViewport({ scale: 1 });
        const view = data.getViewport({
          scale: Math.min(fit ? width / base.width : zoom, maxZoom),
        });
        const density = Math.min(
          devicePixelRatio || 1,
          2,
          Math.sqrt(4500000 / (view.width * view.height)),
        );
        target.width = Math.ceil(view.width * density);
        target.height = Math.ceil(view.height * density);
        target.style.width = view.width + "px";
        target.style.height = view.height + "px";
        const task = data.render({
          canvas: target,
          viewport: view,
          transform: [density, 0, 0, density, 0, 0],
        });
        cancel = () => task.cancel();
        await task.promise;
        if (!cancelled) setReadyPage(page);
      })
      .catch(() => {
        if (!cancelled) {
          setError("This PDF page could not be rendered.");
          onRenderError?.();
        }
      });
    return () => {
      cancelled = true;
      cancel?.();
    };
  }, [pdf, page, fit, width, zoom, onRenderError]);

  function go(value: number) {
    if (pdf && Number.isInteger(value) && value >= 1 && value <= pdf.numPages) {
      setError("");
      setPage(value);
      setJump("");
      onPageChange?.(value);
    }
  }

  function changeZoom(delta: number) {
    setFit(false);
    setZoom((value) => Math.max(minZoom, Math.min(maxZoom, value + delta)));
  }

  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await reader.current?.requestFullscreen();
    } catch {
      setFullscreenError(true);
    }
  }

  return (
    <section
      ref={reader}
      aria-label="PDF reader"
      className="space-y-3 rounded-2xl border border-[#F8F4EA]/12 bg-[#141414] p-3 fullscreen:overflow-auto"
    >
      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C81028]/40 bg-[#080808] p-3 text-sm text-[#F8F4EA]">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => {
              setError("");
              setPdf(undefined);
              setReadyPage(0);
              setRetryToken((n) => n + 1);
            }}
            className="nl-btn-outline min-h-9 px-3 py-1 text-xs"
          >
            Retry
          </button>
        </div>
      ) : (
        readyPage !== page && <Loading>Loading PDF page…</Loading>
      )}

      <div
        ref={viewport}
        className="min-w-0 overflow-auto rounded-xl bg-[#080808]"
      >
        <canvas
          ref={canvas}
          role="img"
          aria-label={`PDF page ${page}`}
          className="mx-auto block"
          hidden={!pdf || Boolean(error)}
        />
      </div>

      {pdf && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => go(page - 1)}
              className="grid h-11 w-11 place-items-center rounded-xl border border-[#F8F4EA]/15 bg-[#080808] text-[#F8F4EA] disabled:opacity-40"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <span
              role="status"
              className="min-w-[84px] rounded-full bg-[#080808] px-3 py-2 text-center text-sm font-medium text-[#F8F4EA]"
            >
              {page} / {pdf.numPages}
            </span>
            <button
              type="button"
              aria-label="Next page"
              disabled={page >= pdf.numPages}
              onClick={() => go(page + 1)}
              className="grid h-11 w-11 place-items-center rounded-xl border border-[#F8F4EA]/15 bg-[#080808] text-[#F8F4EA] disabled:opacity-40"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <form
            className="flex items-center gap-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              go(Number(jump));
            }}
          >
            <input
              aria-label="Jump to page"
              className="nl-input h-11 w-16 px-2 text-center text-sm"
              type="number"
              min={1}
              max={pdf.numPages}
              placeholder="Pg"
              value={jump}
              onChange={(event) => setJump(event.target.value)}
            />
            <button type="submit" className="nl-button h-11 px-3">
              Go
            </button>
          </form>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Zoom out"
              disabled={!fit && zoom <= minZoom}
              onClick={() => changeZoom(-0.25)}
              className="grid h-11 w-11 place-items-center rounded-xl border border-[#F8F4EA]/15 bg-[#080808] text-[#F8F4EA] disabled:opacity-40"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              disabled={!fit && zoom >= maxZoom}
              onClick={() => changeZoom(0.25)}
              className="grid h-11 w-11 place-items-center rounded-xl border border-[#F8F4EA]/15 bg-[#080808] text-[#F8F4EA] disabled:opacity-40"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-pressed={fit}
              onClick={() => setFit(true)}
              className={`min-h-11 rounded-xl border px-3 text-xs font-semibold ${
                fit
                  ? "border-[#F1C66D] bg-[#F1C66D]/15 text-[#F1C66D]"
                  : "border-[#F8F4EA]/15 bg-[#080808] text-[#BEBAB5]"
              }`}
            >
              Fit
            </button>
            {document.fullscreenEnabled && (
              <button
                type="button"
                aria-label="Toggle fullscreen"
                onClick={() => void fullscreen()}
                className="grid h-11 w-11 place-items-center rounded-xl border border-[#F8F4EA]/15 bg-[#080808] text-[#F8F4EA]"
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
      {fullscreenError && (
        <p role="alert" className="text-xs text-[#BEBAB5]">
          Fullscreen is unavailable on this device.
        </p>
      )}
    </section>
  );
}
