/**
 * Client-side image pre-compression utility.
 * Resizes large photos and converts them to WebP (or JPEG fallback) before upload
 * to reduce network transfer time and memory usage.
 */

const MAX_DIMENSION = 1400;
const QUALITY = 0.86;
const SKIP_IF_SMALLER_BYTES = 120 * 1024; // 120 KB

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 o';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

export async function compressImageBeforeUpload(file) {
  if (!file || typeof window === 'undefined') return { file, originalSize: file?.size || 0 };

  const originalSize = file.size;

  // Skip animated GIFs or already-tiny WebP/JPEG files
  if (
    file.type === 'image/gif' ||
    (originalSize <= SKIP_IF_SMALLER_BYTES && (file.type === 'image/webp' || file.type === 'image/jpeg'))
  ) {
    return { file, originalSize };
  }

  try {
    const img = await loadImage(file);
    let { width, height } = img;

    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return { file, originalSize };

    ctx.drawImage(img, 0, 0, width, height);

    let blob = await canvasToBlob(canvas, 'image/webp', QUALITY);
    let ext = 'webp';
    let mime = 'image/webp';

    // Fallback to JPEG if browser doesn't support WebP encoding
    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, 'image/jpeg', QUALITY);
      ext = 'jpg';
      mime = 'image/jpeg';
    }

    // Only use compressed version if it is actually smaller
    if (!blob || blob.size >= originalSize) {
      return { file, originalSize };
    }

    const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');
    const compressedFile = new File([blob], `${baseName}.${ext}`, {
      type: mime,
      lastModified: Date.now(),
    });

    return { file: compressedFile, originalSize };
  } catch {
    // If client decoding fails (e.g. uncommon format), let server sharp handle it
    return { file, originalSize };
  }
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}
