/**
 * A character's head and shoulders, cropped from their full picture.
 *
 * The drawings leave very different amounts of empty space round the character,
 * so one fixed crop makes some of them a few pixels tall. This finds the edges
 * of the drawing itself and fills the box with it.
 */
import React, { useState } from 'react';

const WIDTH = 46; // With the 50px height, reaches the chin of a big-headed character
const SAMPLE = 100;

/** Zoom and shift the picture so the drawn part spans the box from its top */
function cropToDrawing(img: HTMLImageElement): React.CSSProperties | undefined {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SAMPLE;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return undefined;
  context.drawImage(img, 0, 0, SAMPLE, SAMPLE);
  const { data } = context.getImageData(0, 0, SAMPLE, SAMPLE);
  let left = SAMPLE;
  let right = -1;
  let top = SAMPLE;
  for (let i = 0; i < SAMPLE * SAMPLE; i++) {
    if (data[i * 4 + 3] < 60) continue;
    const x = i % SAMPLE;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, Math.floor(i / SAMPLE));
  }
  if (right < 0) return undefined;
  const width = (WIDTH * SAMPLE) / (right - left + 1);
  const height = (width * img.naturalHeight) / img.naturalWidth;
  return { width, height, left: (-left * width) / SAMPLE, top: (-top * height) / SAMPLE };
}

export default function FacePortrait({ src }: { src: string }) {
  const [crop, setCrop] = useState<React.CSSProperties>();
  return (
    <span className="dialogue-portrait" style={{ width: WIDTH }} aria-hidden="true">
      <img
        data-dialogue-portrait
        src={src}
        alt=""
        style={crop}
        onLoad={(event) => setCrop(cropToDrawing(event.currentTarget))}
      />
    </span>
  );
}
