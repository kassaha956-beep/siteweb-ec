const sharp = require('sharp');
const path = require('path');
const fs = require('fs/promises');

const UPLOAD_DIR = path.join(__dirname, '../../uploads');

const MAX_WIDTH = 1200;
const MAX_HEIGHT = 1200;
const WEBP_QUALITY = 82;

async function ensureUploadDir() {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
}

/**
 * Compresses and optimizes a product image buffer into WebP format.
 * - Auto-rotates based on EXIF orientation
 * - Resizes down to max 1200x1200 without upscaling
 * - Strips metadata and encodes as optimized WebP
 */
async function processAndSaveProductImage(buffer, originalName = 'image') {
  await ensureUploadDir();

  const originalSize = buffer.length;
  const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  const filename = `prod-${uniqueSuffix}.webp`;
  const outputPath = path.join(UPLOAD_DIR, filename);

  const pipeline = sharp(buffer, { failOn: 'none' })
    .rotate()
    .resize({
      width: MAX_WIDTH,
      height: MAX_HEIGHT,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({
      quality: WEBP_QUALITY,
      effort: 4,
      smartSubsample: true,
    });

  const info = await pipeline.toFile(outputPath);

  const compressedSize = info.size || 0;
  const savedPercent =
    originalSize > 0
      ? Math.max(0, Math.round(((originalSize - compressedSize) / originalSize) * 100))
      : 0;

  return {
    filename,
    imageUrl: `/uploads/${filename}`,
    originalName,
    originalSize,
    compressedSize,
    savedPercent,
    width: info.width,
    height: info.height,
    format: info.format || 'webp',
  };
}

module.exports = {
  UPLOAD_DIR,
  processAndSaveProductImage,
};
