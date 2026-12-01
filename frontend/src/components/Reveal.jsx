'use client';

import React from 'react';
import { motion } from 'framer-motion';

const VARIANTS = {
  up: {
    hidden: { opacity: 0, y: 42, scale: 0.97 },
    visible: { opacity: 1, y: 0, scale: 1 },
  },
  scale: {
    hidden: { opacity: 0, scale: 0.86 },
    visible: { opacity: 1, scale: 1 },
  },
  left: {
    hidden: { opacity: 0, x: -48 },
    visible: { opacity: 1, x: 0 },
  },
  right: {
    hidden: { opacity: 0, x: 48 },
    visible: { opacity: 1, x: 0 },
  },
};

export default function Reveal({ children, delay = 0, variant = 'up', className = '' }) {
  const v = VARIANTS[variant] || VARIANTS.up;

  return (
    <motion.div
      initial={v.hidden}
      whileInView={v.visible}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: 0.72,
        delay: delay / 1000,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
