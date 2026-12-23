import { fileToDataUrl, saveMediaDataUrl } from '../store/idbMedia';

export interface ProcessedPhoto {
  mediaRef: string;
  previewUrl: string;
  filename: string;
  sizeBytes: number;
  widthPx: number;
  heightPx: number;
}

function measureImage(src: string): Promise<{ widthPx: number; heightPx: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ widthPx: img.naturalWidth || 0, heightPx: img.naturalHeight || 0 });
    img.onerror = () => resolve({ widthPx: 0, heightPx: 0 });
    img.src = src;
  });
}

export async function processUploadedPhoto(file: File, prefix: string): Promise<ProcessedPhoto> {
  const dataUrl = await fileToDataUrl(file);
  const { widthPx, heightPx } = await measureImage(dataUrl);
  const mediaId = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 999)}`;
  const mediaRef = await saveMediaDataUrl(mediaId, dataUrl);
  return {
    mediaRef,
    previewUrl: dataUrl,
    filename: file.name,
    sizeBytes: file.size,
    widthPx,
    heightPx,
  };
}

export async function measureSamplePhoto(src: string, filename: string): Promise<ProcessedPhoto> {
  const { widthPx, heightPx } = await measureImage(src);
  return {
    mediaRef: src,
    previewUrl: src,
    filename,
    sizeBytes: 184000,
    widthPx,
    heightPx,
  };
}
