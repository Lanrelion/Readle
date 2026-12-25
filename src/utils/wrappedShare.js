/**
 * Wait until all document fonts and images inside `node` are settled.
 */
async function waitForAssets(node) {
  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await Promise.all([
        document.fonts.load('700 48px "Cormorant Garamond"'),
        document.fonts.load('500 32px "Cormorant Garamond"'),
        document.fonts.load('400 32px "Cormorant Garamond"'),
        document.fonts.load('400 18px "Zen Old Mincho"'),
        document.fonts.load('500 18px "Inter"'),
      ]);
      await document.fonts.ready;
    } catch {
      // Proceed even if font readiness rejects offline
    }
  }

  const images = [...(node?.querySelectorAll?.('img') || [])];
  await Promise.all(
    images.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete) return resolve();
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        })
    )
  );
}

/**
 * Capture a DOM node at exact target dimensions as a PNG File.
 * Uses `cacheBust: false` and `pixelRatio: 1` so offline exports match the
 * 1080×1920 or 1080×1080 final frame exactly without network fetches.
 */
export async function renderNodeToPngFile(node, { width, height, fileName }) {
  if (!node) throw new Error('Missing export node');

  await waitForAssets(node);

  const computedBg =
    typeof window !== 'undefined'
      ? window.getComputedStyle(node).backgroundColor
      : undefined;

  const { toBlob } = await import('html-to-image');

  const blob = await toBlob(node, {
    width,
    height,
    canvasWidth: width,
    canvasHeight: height,
    pixelRatio: 1,
    cacheBust: false,
    skipAutoScale: true,
    backgroundColor: computedBg || undefined,
  });

  if (!blob) {
    throw new Error('Could not generate PNG image');
  }

  return new File([blob], fileName, { type: 'image/png' });
}

/**
 * Download an array of File objects as fallback when Web Share with files
 * is unavailable or declined by `navigator.canShare`.
 */
export function downloadFiles(files) {
  files.forEach((file, idx) => {
    window.setTimeout(() => {
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, idx * 180);
  });
}

/**
 * Share PNG files using Web Share API when supported (`canShare({ files })`),
 * otherwise fall back to downloading every image.
 * Contains zero analytics or tracking.
 */
export async function shareOrDownloadFiles(files, { title = 'garder. Wrapped' } = {}) {
  const list = Array.isArray(files) ? files.filter(Boolean) : [];
  if (list.length === 0) return { method: 'none' };

  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: list });

  if (canShareFiles) {
    try {
      await navigator.share({ title, files: list });
      return { method: 'share' };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { method: 'cancelled' };
      }
      // Fall through to direct download on unexpected share failure
    }
  }

  downloadFiles(list);
  return { method: 'download' };
}
