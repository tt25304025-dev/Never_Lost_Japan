import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Video, Plus } from "lucide-react";

type CourseHeroProps = {
  level?: string;
  subtitle?: string;
  thumbnail?: string;
  videoCount?: number;
};

export default function CourseHero({
  level = "N1",
  subtitle = "Advanced Level",
  thumbnail = "/images/japanese/nihongo-mori/jlpt-n1.png",
  videoCount,
}: CourseHeroProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.15 }}
      className="px-4 mb-5"
      id="course-hero-card"
    >
      <div
        className="relative w-full rounded-[24px] overflow-hidden"
        style={{
          background: "linear-gradient(145deg, rgba(16,16,16,0.9), rgba(11,11,11,0.95))",
          border: "1px solid rgba(200,164,93,0.15)",
          boxShadow: "0 0 30px rgba(177,18,38,0.1), 0 8px 40px rgba(0,0,0,0.5)",
        }}
      >
        {/* Background ambient glow/image */}
        <div className="absolute inset-0 z-0 opacity-40">
          <img src="/images/japanese/hero-bg.png" alt="Hero Background" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
          <div
            className="absolute inset-0"
            style={{
              background: "radial-gradient(ellipse at 70% 30%, rgba(193,18,31,0.4), transparent 70%)",
            }}
          />
        </div>

        <div className="flex items-start p-4 gap-4 relative z-10">
          {/* Left - JLPT N1 Thumbnail */}
          <div className="relative w-[110px] h-[110px] shrink-0 rounded-xl overflow-hidden border-2 border-white/90 bg-white">
            <img src={thumbnail} alt={`JLPT ${level} Thumbnail`} className="absolute inset-0 w-full h-full object-cover" />
          </div>

          {/* Right - Title, Description, Stats, Buttons */}
          <div className="flex-1 min-w-0">
            {/* Title */}
            <h2 className="text-[14px] font-bold text-white tracking-wide mb-1 leading-tight">
              JLPT {level} – {subtitle}
            </h2>
            
            {/* Description */}
            <p className="text-[10px] text-white/60 leading-[1.5] font-light mb-3">
              Complete JLPT {level} lessons including grammar, kanji, vocabulary, reading and listening.
            </p>

            {videoCount !== undefined && <p className="mb-3 flex items-center gap-2 text-sm text-[#D4B76A]">
              <Video className="h-4 w-4" aria-hidden="true" /> {videoCount} videos
            </p>}

            {/* Action Buttons */}
            <div className="flex gap-2">
              <Link to="/japanese/nihongo-mori"
                className="flex-1 flex items-center justify-center gap-1.5 py-[6px] rounded-full text-[10px] font-medium text-[#C1121F]"
                style={{
                  background: "transparent",
                  border: "1px solid #C1121F",
                }}
              >
                <img src="/images/japanese/nihongo-mori/hero.png" width={12} height={12} alt="logo" className="rounded-full" />
                Browse courses
              </Link>

              <Link to="/library/pdfs"
                className="flex-1 flex items-center justify-center gap-1.5 py-[6px] rounded-full text-[10px] font-medium text-[#C8A45D]"
                style={{
                  background: "transparent",
                  border: "1px solid #C8A45D",
                }}
              >
                <Plus className="w-3 h-3 text-[#C8A45D]" strokeWidth={2} />
                PDFs
              </Link>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
