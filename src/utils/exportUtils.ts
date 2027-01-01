/**
 * Utility functions for exporting rendered memo/report canvases to JPEG or PDF.
 */

export const toJpegFileName = (fileName: string): string => {
  if (/\.pdf$/i.test(fileName)) {
    return fileName.replace(/\.pdf$/i, '.jpg');
  }
  if (/\.jpe?g$/i.test(fileName)) {
    return fileName;
  }
  return `${fileName}.jpg`;
};

const triggerBrowserDownload = (href: string, fileName: string) => {
  const link = document.createElement('a');
  link.href = href;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

/**
 * Downloads an HTMLCanvasElement as a high-quality JPEG file with the same base name.
 */
export const downloadCanvasAsJpeg = (
  canvas: HTMLCanvasElement,
  fileName: string,
  quality = 0.95
): Promise<void> => {
  const jpegFileName = toJpegFileName(fileName);

  return new Promise((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob);
            triggerBrowserDownload(url, jpegFileName);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          } else {
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            triggerBrowserDownload(dataUrl, jpegFileName);
          }
          resolve();
        },
        'image/jpeg',
        quality
      );
    } else {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      triggerBrowserDownload(dataUrl, jpegFileName);
      resolve();
    }
  });
};
