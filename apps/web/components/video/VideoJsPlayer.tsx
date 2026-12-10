"use client";

import { useEffect, useRef } from "react";
import videojs from "video.js";
import type Player from "video.js/dist/types/player";
import "video.js/dist/video-js.css";

type Props = {
  src: string;
  poster?: string;
  onTimeUpdate?: (seconds: number) => void;
  onEnded?: () => void;
  startAt?: number;
};

export default function VideoJsPlayer({ src, poster, onTimeUpdate, onEnded, startAt = 0 }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerRef = useRef<Player | null>(null);

  useEffect(() => {
    if (!videoRef.current) return;

    const player = videojs(videoRef.current, {
      controls: true,
      fluid: true,
      responsive: true,
      playsinline: true,
      preload: "metadata",
      sources: [{ src, type: "video/mp4" }],
      poster,
    });

    playerRef.current = player;

    if (startAt > 0) {
      player.one("loadedmetadata", () => {
        player.currentTime(startAt);
      });
    }

    const onTime = () => {
      const t = player.currentTime();
      if (typeof t === "number" && onTimeUpdate) onTimeUpdate(Math.floor(t));
    };
    player.on("timeupdate", onTime);
    if (onEnded) player.on("ended", onEnded);

    return () => {
      player.off("timeupdate", onTime);
      if (onEnded) player.off("ended", onEnded);
      player.dispose();
      playerRef.current = null;
    };
  }, [src, poster, onEnded, onTimeUpdate, startAt]);

  return (
    <div data-vjs-player className="w-full rounded-2xl overflow-hidden border border-[rgba(200,164,93,0.2)]">
      <video ref={videoRef} className="video-js vjs-big-play-centered vjs-theme-city" playsInline />
    </div>
  );
}
