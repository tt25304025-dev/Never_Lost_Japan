
import { useEffect, useRef, useState } from "react";
import { Loading } from "../PageFrame";

export default function VideoPlayer({ src, title }: { src: string; title: string }) {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const video = useRef<HTMLVideoElement>(null);
  const position = useRef(0);
  const playing = useRef(false);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const restore = () => {
      if (position.current > 0) element.currentTime = position.current;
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
      element.pause();
      element.removeAttribute("src");
      element.load();
    };
  }, []);
  return <div className="space-y-2">
    <div className="aspect-video overflow-hidden rounded-2xl border border-[#C8A45D]/25 bg-black">
      <video ref={video} src={src} aria-label={title} controls playsInline preload="metadata"
        className="h-full w-full object-contain"
        onTimeUpdate={(event) => {
          position.current = event.currentTarget.currentTime;
          playing.current = !event.currentTarget.paused;
        }}
        onLoadedMetadata={() => setState("ready")} onError={() => setState("error")} />
    </div>
    {state === "loading" && <Loading>Loading video…</Loading>}
    {state === "error" && <p role="alert" className="text-red-200">The video could not be played. Reload the page to request access again.</p>}
  </div>;
}
