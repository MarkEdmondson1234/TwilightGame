/**
 * The hand-drawn chalk border, at any size. The corners keep their shape and
 * only the plain edges stretch, so what goes inside can be laid out normally
 * rather than being positioned over a picture. Size it from the outside; the
 * padding that keeps contents clear of the line is in paintedPanel.css.
 */
import React from 'react';
import { uiAssets } from '../assets';
import '../src/styles/paintedPanel.css';

interface PaintedPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export default function PaintedPanel({ children, className = '', ...rest }: PaintedPanelProps) {
  return (
    <div {...rest} className={`painted-panel ${className}`}>
      <div
        aria-hidden="true"
        className="painted-panel-frame"
        style={{ borderImageSource: `url("${uiAssets.panel_frame}")` }}
      />
      {children}
    </div>
  );
}

/** The wooden name sign. It grows with the name instead of the name shrinking to fit. */
export function WoodenSign({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-nameplate
      className="wooden-sign"
      style={{ borderImageSource: `url("${uiAssets.panel_sign}")` }}
    >
      {children}
    </div>
  );
}
