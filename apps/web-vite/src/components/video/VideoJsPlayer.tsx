import { useEffect, useRef, useState } from "react";
import { Loading } from "../PageFrame";

export default function VideoPlayer({
  src,
  title,
  initialTime = 0,
  onProgress,
  onPlaybackError,
}: {
  src: string;
  title: string;
  initialTime?: number;
  onProgress?: (seconds: number) => void;
  onPlaybackError?: () => void;
}) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const video = useRef<HTMLVideoElement>(null);
  const position = useRef(initialTime);
  const playing = useRef(false);
  const lastSavedAt = useRef(0);

  useEffect(() => {
    if (initialTime > 0 && position.current === 0) {
      position.current = initialTime;
    }
  }, [initialTime]);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const restore = () => {
      if (position.current > 0) {
        element.currentTime = position.current;
      }
      if (playing.current) void element.play().catch(() => undefined);
      setState("ready");
    };
    element.addEventListener("loadedmetadata", restore);
    return () => {
      element.removeEventListener("loadedmetadata", restore);
    };
  }, [src]);

  useEffect(() => {
    const element = video.current;
    return () => {
      if (!element) return;
      if (position.current > 0 && onProgress) {
        onProgress(Math.floor(position.current));
      }
      element.pause();
      element.removeAttribute("src");
      element.load();
    };
  }, [onProgress]);

  function emitThrottled(force = false) {
    if (!onProgress) return;
    const now = Date.now();
    if (force || now - lastSavedAt.current >= 10000) {
      lastSavedAt.current = now;
      onProgress(Math.floor(position.current));
    }
  }

  return (
    <div className="space-y-2">
      <div className="aspect-video overflow-hidden rounded-2xl border border-[#F8F4EA]/15 bg-black">
        <video
          ref={video}
          src={src}
          aria-label={title}
          controls
          playsInline
          preload="metadata"
          className="h-full w-full object-contain"
          onTimeUpdate={(event) => {
            position.current = event.currentTarget.currentTime;
            playing.current = !event.currentTarget.paused;
            emitThrottled(false);
          }}
          onPause={() => emitThrottled(true)}
          onLoadedMetadata={() => setState("ready")}
          onError={() => {
            setState("error");
            onPlaybackError?.();
          }}
        />
      </div>
      {state === "loading" && <Loading>Loading video…</Loading>}
      {state === "error" && (
        <p role="alert" className="rounded-xl border border-[#C81028]/40 bg-[#141414] p-3 text-sm text-[#F8F4EA]">
          The video could not be played. Reload to request access again or report a technical problem below.
        </p>
      )}
    </div>
  );
}
