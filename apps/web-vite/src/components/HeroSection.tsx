import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Play } from "lucide-react";
export default function HeroSection() {
  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.8, delay: 0.1 }}
      className="relative w-full h-[400px] overflow-hidden"
      id="hero-section"
    >
      {/* Background Image */}
      <picture>
        <source media="(max-width: 600px)" srcSet="/images/hero-mobile.webp" type="image/webp" />
        <source srcSet="/images/hero-desktop.webp" type="image/webp" />
        <img fetchPriority="high" src="/images/hero-bg.png" alt="Yaka warrior meets samurai" className="absolute inset-0 w-full h-full object-cover object-center" />
      </picture>

      {/* Top gradient for header blending */}
      <div className="absolute inset-x-0 top-0 h-24 gradient-hero-top z-10" />

      {/* Bottom cinematic gradient overlay */}
      <div className="absolute inset-0 gradient-cinematic z-10" />

      {/* Content Overlay */}
      <div className="absolute inset-0 z-20 flex flex-col justify-end items-center text-center px-5 pb-7">
        {/* Title */}
        <motion.div
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.4, ease: "easeOut" }}
        >
          <h1
            className="text-[28px] leading-[1.15] font-bold tracking-wide text-white"
            style={{ fontFamily: "'Cinzel', serif" }}
          >
            NEVER FEEL
            <br />
            LOST IN{" "}
            <span className="text-[#C1121F] text-glow-red">JAPAN</span>
          </h1>
        </motion.div>

        {/* Subtitle */}
        <motion.p
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.6, ease: "easeOut" }}
          className="mt-2.5 text-[11px] tracking-[0.1em] text-white/65 font-light uppercase leading-relaxed"
        >
          A community of foreigners
          <br />
          helping foreigners in Japan
        </motion.p>

        {/* Buttons */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.8, ease: "easeOut" }}
          className="mt-5 flex flex-wrap items-center justify-center gap-3"
        >
          {/* Explore Now Button */}
          <Link to="/japanese/nihongo-mori"
            className="px-6 py-2.5 rounded-full bg-[#C1121F] text-white text-[12px] font-semibold tracking-[0.15em] uppercase glow-red transition-all duration-300"
            id="hero-explore-btn"
          >
            EXPLORE NOW
          </Link>

          {/* How it Works Button */}
          <Link to="/library/pdfs"
            className="flex items-center gap-2 px-5 py-2.5 rounded-full glass border border-white/10 text-white/75 text-[12px] font-medium tracking-[0.12em] uppercase transition-all duration-300 hover:border-white/20"
            id="hero-how-btn"
          >
            <div className="w-5 h-5 rounded-full border border-white/40 flex items-center justify-center">
              <Play className="w-2.5 h-2.5 fill-white/80 ml-0.5" />
            </div>
            PDF LIBRARY
          </Link>
        </motion.div>
      </div>
    </motion.section>
  );
}
