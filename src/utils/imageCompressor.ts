export interface CompressedImageResult {
  dataUrl: string;
  base64: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  sizeBytes: number;
  thumbnailDataUrl: string;
}

function estimateBase64Bytes(base64: string): number {
  const padding = (base64.match(/=+$/)?.[0].length) || 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('No se pudo leer la imagen.'));
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo de imagen.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo decodificar la imagen seleccionada.'));
    img.src = src;
  });
}

function renderToJpeg(img: HTMLImageElement, maxEdge: number, quality: number) {
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxEdge || height > maxEdge) {
    if (width >= height) {
      height = Math.round((height / width) * maxEdge);
      width = maxEdge;
    } else {
      width = Math.round((width / height) * maxEdge);
      height = maxEdge;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tu navegador no permite comprimir imágenes con Canvas.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const base64 = dataUrl.split(',')[1] || '';
  return {
    dataUrl,
    base64,
    width: canvas.width,
    height: canvas.height,
    sizeBytes: estimateBase64Bytes(base64),
  };
}

/**
 * Compresses an uploaded/captured food image client-side for fast mobile uploads
 * and generates a compact thumbnail suitable for localStorage persistence.
 */
export async function compressImageFile(
  file: Blob,
  options: { maxEdge?: number; quality?: number } = {}
): Promise<CompressedImageResult> {
  const maxEdge = options.maxEdge ?? 1024;
  const quality = options.quality ?? 0.82;

  const originalDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(originalDataUrl);

  const main = renderToJpeg(img, maxEdge, quality);
  const thumb = renderToJpeg(img, 240, 0.72);

  return {
    dataUrl: main.dataUrl,
    base64: main.base64,
    mimeType: 'image/jpeg',
    width: main.width,
    height: main.height,
    sizeBytes: main.sizeBytes,
    thumbnailDataUrl: thumb.dataUrl,
  };
}
