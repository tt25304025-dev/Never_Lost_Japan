"use client";

import { motion } from "framer-motion";
import { MoreVertical } from "lucide-react";
import Image from "next/image";

const videos = [
  {
    title: "How I Passed Fuchu Driving Test | Step by Step",
    creator: "Sahan in Japan",
    views: "2.1K views",
    time: "2 days ago",
    duration: "12:45",
    thumbnail: "/images/video-driving.jpg",
  },
  {
    title: "Everything About Senmon Gakko in Japan",
    creator: "Nimasha",
    views: "1.6K views",
    time: "5 days ago",
    duration: "8:32",
    thumbnail: "/images/video-senmon.jpg",
  },
  {
    title: "PR Application Full Checklist (2024 Updated)",
    creator: "NeverLost Japan",
    views: "3.4K views",
    time: "1 week ago",
    duration: "6:18",
    thumbnail: "/images/video-pr.jpg",
  },
];

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.1,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: "easeOut" as const },
  },
};

export default function TrendingVideos() {
  return (
    <section className="px-4 py-4 pb-6" id="trending-videos-section">
      {/* Bordered container like mockup */}
      <div className="rounded-2xl border border-white/[0.06] bg-[#0B0B0B]/40 p-4">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-between mb-4"
        >
          <div className="flex items-center gap-2">
            <span className="text-[#C8A45D] text-base">🔥</span>
            <h2
              className="text-[14px] font-bold tracking-[0.15em] text-white uppercase"
              style={{ fontFamily: "'Cinzel', serif" }}
            >
              TRENDING VIDEOS
            </h2>
          </div>
          <button
            className="text-[11px] font-medium tracking-wider text-[#C1121F] flex items-center gap-1"
            id="trending-videos-see-all"
          >
            See all
            <span className="text-[#C8A45D] text-sm">🔥</span>
          </button>
        </motion.div>

        {/* Video Cards */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-30px" }}
          className="flex flex-col gap-3"
        >
          {videos.map((video, index) => (
            <motion.div
              key={video.title}
              variants={cardVariants}
              className="video-card flex gap-3 p-2 rounded-xl border border-white/[0.04] bg-[#101010]/50 cursor-pointer"
              id={`video-card-${index}`}
            >
              {/* Thumbnail */}
              <div className="relative flex-shrink-0 w-[130px] h-[90px] rounded-lg overflow-hidden">
                <Image
                  src={video.thumbnail}
                  alt={video.title}
                  fill
                  className="object-cover"
                  sizes="130px"
                />

                {/* Dark overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />

                {/* Duration Badge */}
                <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm">
                  <span className="text-[10px] font-semibold text-white/90 tabular-nums">
                    {video.duration}
                  </span>
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 flex flex-col justify-between py-0.5 min-w-0">
                <h3 className="text-[13px] font-semibold text-white/90 leading-snug line-clamp-2">
                  {video.title}
                </h3>

                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                  <span className="text-[11px] text-white/50 font-medium truncate">
                    {video.creator}
                  </span>
                  <span className="w-1 h-1 rounded-full bg-[#C1121F] flex-shrink-0" />
                  <span className="text-[11px] text-white/35 font-light whitespace-nowrap">
                    {video.views}
                  </span>
                  <span className="text-[11px] text-white/25 font-light">•</span>
                  <span className="text-[11px] text-white/35 font-light whitespace-nowrap">
                    {video.time}
                  </span>
                </div>
              </div>

              {/* More Options */}
              <motion.button
                whileTap={{ scale: 0.9 }}
                className="self-start p-1 mt-0.5 flex-shrink-0"
                aria-label="More options"
              >
                <MoreVertical className="w-4 h-4 text-white/25" />
              </motion.button>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
