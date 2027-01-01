/** World pictures exclude page elements such as the HUD and chat. */
import { RenderTexture, type Application } from 'pixi.js';
import { CAMERA } from '../constants';

type PictureSource = Pick<Application, 'stage' | 'renderer' | 'canvas'>;
let source: PictureSource | null = null;

export function setPictureSource(app: PictureSource | null): void {
  source = app;
}

export function getPictureSource(): PictureSource | null {
  return source;
}

/**
 * Render on demand so WebGL can discard the screen buffer between frames.
 * Rendering the stage into a viewport-sized target keeps its zoom and the
 * renderer's background colour, even when the map extends beyond the screen.
 */
export function drawViewport(
  { stage, renderer }: PictureSource,
  ctx: CanvasRenderingContext2D,
  size: HTMLCanvasElement
): void {
  const { width, height } = renderer.screen;
  const target = RenderTexture.create({ width, height, resolution: renderer.resolution });
  try {
    renderer.render({
      container: stage,
      target,
      clear: true,
      clearColor: renderer.background.color,
    });
    const pixels = renderer.extract.canvas(target) as HTMLCanvasElement;
    try {
      ctx.drawImage(pixels, 0, 0, size.width, size.height);
    } finally {
      // Release the full-size canvas promptly on iPads.
      pixels.width = pixels.height = 0;
    }
  } finally {
    target.destroy(true);
  }
}

/** Compress an inventory photo to a JPEG data URL. */
export async function captureGameViewport(canvas: HTMLCanvasElement): Promise<string> {
  if (!source || source.canvas !== canvas) throw new Error('[cameraCapture] World unavailable');

  const photo = document.createElement('canvas');
  photo.width = CAMERA.CAPTURE_WIDTH;
  photo.height = Math.round(photo.width * canvas.height / canvas.width);
  const ctx = photo.getContext('2d');
  if (!ctx) throw new Error('[cameraCapture] Could not get 2D context');

  try {
    drawViewport(source, ctx, photo);
    return photo.toDataURL('image/jpeg', CAMERA.JPEG_QUALITY);
  } finally {
    photo.width = photo.height = 0;
  }
}
