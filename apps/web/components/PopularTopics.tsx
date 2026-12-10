"use client";

import { motion } from "framer-motion";
import { FileText, Briefcase, Home, Car } from "lucide-react";
import Image from "next/image";

const topics = [
  {
    title: "Visa Renewal Guide",
    posts: 128,
    icon: FileText,
    image: "/images/topic-visa.jpg",
  },
  {
    title: "Job Interview Experiences",
    posts: 98,
    icon: Briefcase,
    image: "/images/topic-jobs.jpg",
  },
  {
    title: "Apartment Hunting Tips",
    posts: 76,
    icon: Home,
    image: "/images/topic-apartment.jpg",
  },
  {
    title: "Driving License in Japan",
    posts: 64,
    icon: Car,
    image: "/images/topic-driving.jpg",
  },
];

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.1,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, x: 30 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.5, ease: "easeOut" as const },
  },
};

export default function PopularTopics() {
  return (
    <section className="px-4 py-4" id="popular-topics-section">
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
              POPULAR TOPICS
            </h2>
          </div>
          <button
            className="text-[11px] font-medium tracking-wider text-[#C1121F] flex items-center gap-1"
            id="popular-topics-see-all"
          >
            See all
            <span className="text-[#C8A45D] text-sm">🔥</span>
          </button>
        </motion.div>

        {/* Scrollable Cards */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-30px" }}
          className="flex gap-3 overflow-x-auto hide-scrollbar -mx-1 px-1 pb-1"
        >
          {topics.map((topic, index) => {
            const Icon = topic.icon;
            return (
              <motion.div
                key={topic.title}
                variants={cardVariants}
                className="topic-card relative flex-shrink-0 w-[155px] h-[195px] rounded-2xl overflow-hidden border border-white/[0.06] cursor-pointer"
                id={`topic-card-${index}`}
              >
                {/* Background Image */}
                <Image
                  src={topic.image}
                  alt={topic.title}
                  fill
                  className="object-cover"
                  sizes="155px"
                />

                {/* Dark overlay */}
                <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/25 to-black/85" />

                {/* Category Icon Badge */}
                <div className="absolute top-2.5 left-2.5 w-8 h-8 rounded-lg bg-[#0B0B0B]/80 backdrop-blur-sm flex items-center justify-center border border-[rgba(200,164,93,0.15)]">
                  <Icon className="w-4 h-4 text-[#C8A45D]" strokeWidth={1.8} />
                </div>

                {/* Bottom Content */}
                <div className="absolute bottom-0 left-0 right-0 p-3">
                  <h3 className="text-[13px] font-semibold text-white leading-tight mb-0.5">
                    {topic.title}
                  </h3>
                  <p className="text-[10px] text-white/40 font-light">
                    {topic.posts} posts
                  </p>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
