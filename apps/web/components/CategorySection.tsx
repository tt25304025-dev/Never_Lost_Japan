"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";

const categories = [
  { image: "/images/Japanese.png", label: "JAPANESE", href: "/japanese" },
  { image: "/images/Visa.png", label: "VISA", href: undefined },
  { image: "/images/job.png", label: "JOBS", href: undefined },
  { image: "/images/school.png", label: "SCHOOLS", href: undefined },
  { image: "/images/Driving.png", label: "DRIVING", href: undefined },
  { image: "/images/life.png", label: "LIFE", href: undefined },
];

const containerVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.2,
    },
  },
};

const itemVariants = {
  hidden: { scale: 0.8, opacity: 0 },
  visible: {
    scale: 1,
    opacity: 1,
    transition: { type: "spring" as const, stiffness: 260, damping: 20 },
  },
};

export default function CategorySection() {
  return (
    <section className="px-3 py-5" id="category-section">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-50px" }}
        className="flex justify-between gap-1"
      >
        {categories.map((cat) => {
          const inner = (
            <>
              <div className="w-[56px] h-[56px] rounded-full flex items-center justify-center transition-all duration-300 group-hover:shadow-[0_0_20px_rgba(200,164,93,0.2)] group-active:shadow-[0_0_25px_rgba(193,18,31,0.25)] relative overflow-hidden">
                <Image
                  src={cat.image}
                  alt={cat.label}
                  fill
                  className="object-cover"
                  sizes="56px"
                />
              </div>
              <span className="text-[9px] font-medium tracking-wider text-white/55 uppercase text-center leading-tight">
                {cat.label}
              </span>
            </>
          );

          if (cat.href) {
            return (
              <motion.div
                key={cat.label}
                variants={itemVariants}
                className="flex flex-col items-center gap-2 min-w-0 flex-1 group"
                id={`category-${cat.label.toLowerCase().replace(/\s+/g, "-")}`}
              >
                <Link href={cat.href} className="flex flex-col items-center gap-2 min-w-0">
                  {inner}
                </Link>
              </motion.div>
            );
          }

          return (
            <motion.button
              key={cat.label}
              variants={itemVariants}
              whileTap={{ scale: 0.9 }}
              className="flex flex-col items-center gap-2 min-w-0 flex-1 group"
              id={`category-${cat.label.toLowerCase().replace(/\s+/g, "-")}`}
            >
              {inner}
            </motion.button>
          );
        })}
      </motion.div>
    </section>
  );
}
