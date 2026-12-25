/**
 * The picture that goes with "Report a problem" (components/ReportProblem.tsx).
 *
 * Only the world canvas is copied. Everything drawn as page elements (chat,
 * the account screen, menus) is left out because it can hold names. Names and
 * speech that are drawn *in* the world carry PRIVATE_LABEL and are hidden for
 * the one frame that is copied. **Any new text a player typed, or a player's
 * name, drawn with PixiJS must be given this label** (tests/reportPicture.test.ts).
 */
import type { Application, Container } from 'pixi.js';

/** Pixi `label` for anything that shows a player's name or words. */
export const PRIVATE_LABEL = 'player-private';

const MAX_SIDE_PX = 1280;
const JPEG_QUALITY = 0.75;

type PictureSource = Pick<Application, 'stage' | 'canvas' | 'render'>;
let source: PictureSource | null = null;

/** Called by the renderer when the world canvas is made, and with null when it goes. */
export function setPictureSource(app: PictureSource | null): void {
  source = app;
}

/** Hide everything private under `root`. Returns the undo. */
export function hidePrivate(root: Container): () => void {
  const hidden: Container[] = [];
  const visit = (node: Container): void => {
    if (!node.visible) return;
    if (node.label === PRIVATE_LABEL) {
      node.visible = false;
      hidden.push(node);
      return;
    }
    for (const child of node.children) visit(child);
  };
  visit(root);
  return () => {
    for (const node of hidden) node.visible = true;
  };
}

/**
 * Take the picture. Null when there is no world to photograph (title page,
 * crash screen) or anything goes wrong: a report without a picture is still
 * worth having. A black picture is kept, since that is what the player sees.
 *
 * The render and the copy happen before the first await, so the canvas cannot
 * have been cleared and the player never sees the frame with names missing.
 */
export async function takeReportPicture(): Promise<Blob | null> {
  if (!source) return null;
  const { stage, canvas } = source;
  const small = document.createElement('canvas');
  try {
    const scale = Math.min(1, MAX_SIDE_PX / Math.max(canvas.width, canvas.height));
    small.width = Math.round(canvas.width * scale);
    small.height = Math.round(canvas.height * scale);
    const context = small.getContext('2d');
    if (!context) return null;

    const restore = hidePrivate(stage);
    try {
      source.render();
      context.drawImage(canvas, 0, 0, small.width, small.height);
    } finally {
      restore();
      source.render();
    }
    return await new Promise((done) => small.toBlob(done, 'image/jpeg', JPEG_QUALITY));
  } catch (error) {
    console.warn('[ReportPicture] Could not take a picture:', error);
    return null;
  } finally {
    // iPads keep a canvas's memory until it is collected unless it is emptied.
    small.width = small.height = 0;
  }
}
