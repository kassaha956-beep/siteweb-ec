'use client';

import React, { useState, useEffect, useRef } from 'react';

// Global 1-by-1 sequential image loading queue so page content renders first
// and photos load progressively one at a time without saturating the network.
const loadedCache = new Set();
const loadQueue = [];
let isProcessing = false;

function processNextInQueue() {
  if (isProcessing || loadQueue.length === 0) return;
  isProcessing = true;

  const task = loadQueue.shift();
  if (!task || loadedCache.has(task.src)) {
    if (task) task.resolve();
    isProcessing = false;
    processNextInQueue();
    return;
  }

  const img = new window.Image();
  img.decoding = 'async';
  img.onload = () => {
    loadedCache.add(task.src);
    task.resolve();
    isProcessing = false;
    processNextInQueue();
  };
  img.onerror = () => {
    task.resolve();
    isProcessing = false;
    processNextInQueue();
  };
  img.src = task.src;
}

function enqueueImageLoad(src) {
  if (!src || loadedCache.has(src)) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    loadQueue.push({ src, resolve });
    processNextInQueue();
  });
}

export default function ProgressiveImage({ src, alt = '', className = '' }) {
  const [ready, setReady] = useState(() => Boolean(src && loadedCache.has(src)));
  const containerRef = useRef(null);

  useEffect(() => {
    if (!src) return;
    if (loadedCache.has(src)) {
      setReady(true);
      return;
    }

    let cancelled = false;
    let observer = null;
    let deferTimer = null;

    const scheduleLoad = () => {
      // Defer slightly so text/layout paints first, then queue 1-by-1
      deferTimer = setTimeout(() => {
        enqueueImageLoad(src).then(() => {
          if (!cancelled) setReady(true);
        });
      }, 40);
    };

    if (typeof IntersectionObserver !== 'undefined' && containerRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            observer.disconnect();
            scheduleLoad();
          }
        },
        { rootMargin: '200px' }
      );
      observer.observe(containerRef.current);
    } else {
      scheduleLoad();
    }

    return () => {
      cancelled = true;
      if (observer) observer.disconnect();
      if (deferTimer) clearTimeout(deferTimer);
    };
  }, [src]);

  return (
    <div ref={containerRef} className="relative w-full h-full bg-[#F5DCE5]/30 overflow-hidden">
      {!ready && (
        <div className="absolute inset-0 bg-gradient-to-br from-[#FFF9F7] via-[#F5DCE5]/40 to-[#FFF9F7] animate-pulse" />
      )}
      {ready && (
        <img
          src={src}
          alt={alt}
          decoding="async"
          className={`${className} animate-in fade-in duration-300`}
        />
      )}
    </div>
  );
}
