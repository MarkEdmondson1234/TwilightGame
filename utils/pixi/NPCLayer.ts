/**
 * NPCLayer - PixiJS-based NPC rendering
 *
 * Handles rendering of NPCs with proper z-ordering relative to foreground sprites.
 * NPCs use dynamic z-index based on their Y position (feet position) for depth sorting.
 *
 * Features:
 * - Multiple NPC sprites
 * - Dynamic z-ordering based on Y position (depth sorting)
 * - Animated sprite support
 * - Horizontal flipping for direction
 * - Viewport culling
 *
 * Usage:
 *   const npcLayer = new NPCLayer();
 *   app.stage.addChild(npcLayer.getContainer());
 *   npcLayer.renderNPCs(npcs, characterScale, gridOffset);
 */

import * as PIXI from 'pixi.js';
import { TILE_SIZE, PLAYER_SIZE } from '../../constants';
import { type Position, Direction, type NPC } from '../../types';
import { textureManager } from '../TextureManager';
import { PlayerSpeechBubble } from './PlayerSpeechBubble';
import { npcSpeechManager } from '../../multiplayer/npcSpeech';
import { performanceMonitor } from '../PerformanceMonitor';
import { getPresenceService } from '../../firebase/safe';
import { PixiLayer } from './PixiLayer';
import { Z_DEPTH_SORTED_BASE } from '../../zIndex';
import { TimeManager, TimeOfDay } from '../TimeManager';
import { mirrorsVerticalStep } from '../npcs/mirrorStep';
import { getCachedPerformanceSettings } from '../performanceTier';

/** How far above an NPC their speech bubble floats, in tiles. */
const NPC_SPEECH_OFFSET_TILES = 1.35;

export class NPCLayer extends PixiLayer {
  private npcSprites: Map<string, PIXI.Sprite> = new Map();
  /** Somebody on this map is not drawn yet: their picture is still on its way. */
  private waitingForTexture = false;
  // NPCs with zIndexOverride below Z_DEPTH_SORTED_BASE are added directly to stage for proper z-sorting
  private stageSprites: Map<string, PIXI.Sprite> = new Map();
  private stageRef: PIXI.Container | null = null;
  // Shared container for depth-sorted entities (sprites, player, NPCs)
  // When set, regular NPCs are added here instead of this.container for cross-layer z-sorting
  private depthContainer: PIXI.Container | null = null;
  // Glow effects behind NPCs
  /** Speech bubbles for NPCs the *other* player is talking to */
  private speechBubbles: Map<string, PlayerSpeechBubble> = new Map();

  private glowGraphics: Map<string, PIXI.Graphics> = new Map();

  constructor() {
    // Base z-index for depth-sorted entities, individual sprites have dynamic z-index
    super(Z_DEPTH_SORTED_BASE, true);
  }

  /**
   * Set stage reference for NPCs that need to sort with other stage elements
   * NPCs with zIndexOverride < Z_DEPTH_SORTED_BASE will be added directly to stage
   */
  setStage(stage: PIXI.Container): void {
    this.stageRef = stage;
  }

  /**
   * Set shared depth-sorted container for cross-layer z-index sorting
   * Regular NPCs will be added to this container instead of the layer's own container
   */
  setDepthContainer(container: PIXI.Container): void {
    this.depthContainer = container;
    // Move existing NPC sprites to depth container
    for (const sprite of this.npcSprites.values()) {
      if (sprite.parent === this.container) {
        this.container.removeChild(sprite);
        container.addChild(sprite);
      }
    }
    // Move glow graphics to depth container
    for (const glow of this.glowGraphics.values()) {
      if (glow.parent === this.container) {
        this.container.removeChild(glow);
        container.addChild(glow);
      }
    }
  }

  /**
   * Get the target container for regular NPCs (shared depth container or own container)
   */
  private getTargetContainer(): PIXI.Container {
    return this.depthContainer ?? this.container;
  }

  /** True while the caller should keep drawing, to show NPCs whose picture has just arrived. */
  isWaitingForTexture(): boolean {
    return this.waitingForTexture;
  }

  /**
   * Render all NPCs with proper z-ordering.
   *
   * Must stay synchronous. It used to await each NPC's picture in turn and hide
   * the previous map's NPCs last, so they stood about in the new area until the
   * final download landed.
   */
  renderNPCs(
    npcs: NPC[],
    characterScale: number = 1.0,
    gridOffset?: Position,
    tileSize: number = TILE_SIZE // Allow override for viewport scaling
  ): void {
    const offsetX = gridOffset?.x ?? 0;
    const offsetY = gridOffset?.y ?? 0;
    performanceMonitor.count('npcDraws');

    // Track which NPCs we've rendered this frame
    const renderedIds = new Set<string>();
    this.waitingForTexture = false;

    // Read once per frame, not per NPC: it decides whose conversation to skip.
    const localUid = getPresenceService().getUid();

    for (const npc of npcs) {
      // Determine if this NPC should be on stage (for low z-index sorting) or in container
      const needsStageZSort =
        npc.zIndexOverride !== undefined && npc.zIndexOverride < Z_DEPTH_SORTED_BASE;
      const useStage = needsStageZSort && this.stageRef !== null;

      // Their picture, or while a new animation frame loads, the one they have on.
      const shown = (useStage ? this.stageSprites : this.npcSprites).get(npc.id)?.texture;
      let texture = textureManager.getTexture(npc.sprite);
      if (!texture) {
        this.waitingForTexture = true;
        if (shown && shown !== PIXI.Texture.EMPTY && !shown.destroyed && shown.source) texture = shown;
      }
      // Nothing to draw yet: left out of renderedIds, so everything of theirs stays hidden.
      if (!texture) continue;
      renderedIds.add(npc.id);

      // Render glow effect if NPC has one (and glows are enabled)
      const perfSettings = getCachedPerformanceSettings();
      if (npc.glow && perfSettings.enableGlows) {
        let glowGfx = this.glowGraphics.get(npc.id);
        if (!glowGfx) {
          glowGfx = new PIXI.Graphics();
          // Add glow behind sprites (lower z-index)
          if (useStage && this.stageRef) {
            this.stageRef.addChild(glowGfx);
          } else {
            this.getTargetContainer().addChild(glowGfx);
          }
          this.glowGraphics.set(npc.id, glowGfx);
        }

        // Calculate glow position and size (use tileSize for viewport scaling)
        const glowX = npc.position.x * tileSize + offsetX;
        const glowY = npc.position.y * tileSize + offsetY;
        const glowRadius = npc.glow.radius * tileSize;

        // Determine intensity based on time of day
        const currentTime = TimeManager.getCurrentTime();
        const isNight =
          currentTime.timeOfDay === TimeOfDay.NIGHT || currentTime.timeOfDay === TimeOfDay.DUSK;
        let intensity: number;
        if (isNight && npc.glow.nightIntensity !== undefined) {
          intensity = npc.glow.nightIntensity;
        } else if (!isNight && npc.glow.dayIntensity !== undefined) {
          intensity = npc.glow.dayIntensity;
        } else {
          intensity = npc.glow.intensity ?? 0.6;
        }

        // Pulse effect if enabled
        let pulseAlpha = intensity;
        if (npc.glow.pulseSpeed) {
          const time = Date.now();
          const pulse = Math.sin((time / npc.glow.pulseSpeed) * Math.PI * 2);
          pulseAlpha = intensity * (0.7 + 0.3 * pulse); // Pulse between 70% and 100%
        }

        // Draw radial gradient glow using concentric circles
        // Use performance tier's glow steps (capped by NPC's config if specified)
        glowGfx.clear();
        const npcSteps = npc.glow.steps ?? 32;
        const steps = Math.min(npcSteps, perfSettings.glowSteps);
        for (let i = steps; i > 0; i--) {
          const stepRadius = (glowRadius * i) / steps;
          // Use quadratic falloff for more natural light attenuation
          const t = i / steps;
          const stepAlpha = pulseAlpha * (1 - t * t) * 0.5;
          glowGfx.circle(glowX, glowY, stepRadius);
          glowGfx.fill({ color: npc.glow.color, alpha: stepAlpha });
        }

        // Z-index: glow appears behind NPC sprite
        const feetY = npc.position.y + (npc.feetYOffset ?? 0.3);
        glowGfx.zIndex = (npc.zIndexOverride ?? Z_DEPTH_SORTED_BASE + Math.floor(feetY * 10)) - 1;
        glowGfx.visible = true;
      } else if (npc.glow && !perfSettings.enableGlows) {
        // Hide glow on low-power devices
        const glowGfx = this.glowGraphics.get(npc.id);
        if (glowGfx) {
          glowGfx.visible = false;
        }
      }

      // Get or create sprite for this NPC
      let sprite = useStage ? this.stageSprites.get(npc.id) : this.npcSprites.get(npc.id);
      if (!sprite) {
        sprite = new PIXI.Sprite();
        sprite.anchor.set(0.5, 0.5); // Center anchor
        if (useStage) {
          this.stageRef!.addChild(sprite);
          this.stageSprites.set(npc.id, sprite);
        } else {
          this.getTargetContainer().addChild(sprite);
          this.npcSprites.set(npc.id, sprite);
        }
      }

      if (sprite.texture !== texture) sprite.texture = texture;

      // NPC sprite scale (default 4.0x) * map characterScale
      const npcScale = (npc.scale || 4.0) * characterScale;

      // Calculate position (center of NPC) - use tileSize for viewport scaling
      sprite.x = npc.position.x * tileSize + offsetX;
      const hoverOffsetY = npc.hover
        ? Math.sin((Date.now() / npc.hover.frequency) * Math.PI * 2) *
          npc.hover.amplitude *
          tileSize
        : 0;
      sprite.y = npc.position.y * tileSize + offsetY + hoverOffsetY;

      // Update size (use tileSize for viewport scaling)
      sprite.width = PLAYER_SIZE * npcScale * tileSize;
      sprite.height = PLAYER_SIZE * npcScale * tileSize;

      // Determine if sprite should be flipped horizontally
      // - Default: flip when facing left (sprites face right by default)
      // - reverseFlip: flip when facing right (for sprites that naturally face left, like ducks)
      // - noFlip: never flip
      let shouldFlip = false;
      if (!npc.noFlip) {
        if (npc.reverseFlip) {
          shouldFlip = npc.direction === Direction.Right;
        } else {
          shouldFlip = npc.direction === Direction.Left;
        }
      }

      // Walking up or down
      if (npc.direction === Direction.Up || npc.direction === Direction.Down) {
        shouldFlip = mirrorsVerticalStep(npc) ?? shouldFlip;
      }

      // Apply horizontal flip
      sprite.scale.x = shouldFlip ? -Math.abs(sprite.scale.x || 1) : Math.abs(sprite.scale.x || 1);

      // Calculate feet position for z-ordering (same calculation as DOM renderer)
      // NPCs are centered on their position, but the visual character's feet
      // are NOT at the bottom of the sprite (there's padding in sprite images)
      // Use a smaller offset (~0.3 tiles) to approximate where feet actually appear.
      // Large sprites (e.g. animals) can override this via feetYOffset.
      const feetY = npc.position.y + (npc.feetYOffset ?? 0.3);

      // Z-index: use override if provided (for layered rooms like shop),
      // otherwise calculate based on feet Y position for proper depth sorting.
      // Base of Z_DEPTH_SORTED_BASE + (feetY * 10) for sub-tile precision.
      sprite.zIndex = npc.zIndexOverride ?? Z_DEPTH_SORTED_BASE + Math.floor(feetY * 10);

      // Show sprite
      sprite.visible = true;

      // A snippet of what this NPC is saying to somebody else, so a
      // conversation is something you can notice from across the square. The
      // manager returns null for our own conversation — we have the dialogue
      // box for that — and for anything that has expired.
      const speech = npcSpeechManager.getSpeech(npc.id, localUid);
      let bubble = this.speechBubbles.get(npc.id);
      if (speech && !bubble) {
        bubble = new PlayerSpeechBubble(this.getTargetContainer());
        this.speechBubbles.set(npc.id, bubble);
      }
      bubble?.update(
        speech,
        sprite.x,
        sprite.y - NPC_SPEECH_OFFSET_TILES * tileSize * characterScale,
        (npc.zIndexOverride ?? Z_DEPTH_SORTED_BASE + Math.floor(feetY * 10)) + 3
      );
    }

    // Remove sprites for NPCs that are no longer in the list
    for (const [npcId, sprite] of this.npcSprites.entries()) {
      if (!renderedIds.has(npcId)) {
        sprite.visible = false;
      }
    }
    for (const [npcId, sprite] of this.stageSprites.entries()) {
      if (!renderedIds.has(npcId)) {
        sprite.visible = false;
      }
    }
    // Hide glow graphics for removed NPCs
    for (const [npcId, glow] of this.glowGraphics.entries()) {
      if (!renderedIds.has(npcId)) {
        glow.visible = false;
      }
    }
    for (const [npcId, bubble] of this.speechBubbles.entries()) {
      if (!renderedIds.has(npcId)) {
        bubble.update(null, 0, 0, 0);
      }
    }
  }

  /**
   * Clear all NPC sprites (required by PixiLayer)
   */
  clear(): void {
    for (const bubble of this.speechBubbles.values()) {
      bubble.destroy();
    }
    this.speechBubbles.clear();

    const targetContainer = this.getTargetContainer();

    // Clear regular NPC sprites (may be in depth container or own container)
    for (const sprite of this.npcSprites.values()) {
      if (sprite.parent === targetContainer) {
        targetContainer.removeChild(sprite);
      }
      sprite.destroy();
    }
    this.npcSprites.clear();

    // Clear stage sprites (remove from stage first)
    for (const sprite of this.stageSprites.values()) {
      if (this.stageRef && sprite.parent === this.stageRef) {
        this.stageRef.removeChild(sprite);
      }
      sprite.destroy();
    }
    this.stageSprites.clear();

    // Clear glow graphics (may be in depth container or own container)
    for (const glow of this.glowGraphics.values()) {
      if (glow.parent === targetContainer) {
        targetContainer.removeChild(glow);
      }
      glow.destroy();
    }
    this.glowGraphics.clear();

    this.waitingForTexture = false;
  }
}
