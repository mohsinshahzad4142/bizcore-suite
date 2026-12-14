/**
 * Compresses an uploaded logo image file client-side using HTML5 Canvas.
 * Preserves aspect ratio, caps dimensions at maxDimension px, and outputs
 * a lightweight Base64 Data URL suitable for IndexedDB storage.
 */
export async function compressLogoFileToDataUrl(
  file: File,
  maxDimension = 320
): Promise<{ dataUrl: string; sizeBytes: number }> {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please upload a PNG, JPEG, WebP, or SVG image file.');
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image exceeds the 5 MB upload limit. Please select a smaller file.');
  }

  // Keep crisp SVG logos compact if under 120 KB
  if (file.type === 'image/svg+xml') {
    const text = await file.text();
    if (text.length > 120_000) {
      throw new Error('SVG file is too large; please use an SVG under 120 KB or a PNG/WebP.');
    }
    const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(text)}`;
    return { dataUrl, sizeBytes: dataUrl.length };
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image file.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable for image compression.');
    }

    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Use WebP when supported for compact size + transparency, fallback to PNG/JPEG
    const outputMime = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    const quality = outputMime === 'image/jpeg' ? 0.86 : 0.9;
    const dataUrl = canvas.toDataURL(outputMime, quality);

    return {
      dataUrl,
      sizeBytes: Math.round((dataUrl.length * 3) / 4),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
