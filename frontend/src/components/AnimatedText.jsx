'use client';

import React from 'react';
import { motion } from 'framer-motion';

/**
 * Animates headings or phrases word-by-word on scroll/mount (LTR & RTL safe).
 */
export default function AnimatedText({
  text = '',
  className = '',
  as = 'span',
  delay = 0,
  stagger = 0.045,
}) {
  const words = String(text || '').split(' ').filter(Boolean);
  const Tag = motion[as] || motion.span;

  return (
    <Tag
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 'some' }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            delayChildren: delay,
            staggerChildren: stagger,
          },
        },
      }}
      className={`inline-block ${className}`}
    >
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          variants={{
            hidden: { opacity: 0, y: 18 },
            visible: {
              opacity: 1,
              y: 0,
              transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
            },
          }}
          className="inline-block me-[0.28em]"
        >
          {word}
        </motion.span>
      ))}
    </Tag>
  );
}
