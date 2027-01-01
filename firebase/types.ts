/**
 * Firebase Data Types
 *
 * TypeScript interfaces for Firestore documents and collections.
 * These map to the data model defined in FIREBASE_PERSISTENCE.md.
 */

import type { StoredItem, StoredPhoto } from '../utils/photoStorage';
import { type Timestamp } from 'firebase/firestore';
import { type CharacterCustomization } from '../GameState';
import { type FarmPlot, type NPCFriendship, type PlacedItem, type DeskContents } from '../types';

// ============================================
// User Profile
// ============================================

export interface UserProfile {
  displayName: string;
  email: string | null;
  createdAt: Timestamp;
  lastLoginAt: Timestamp;
  settings: UserSettings;
}

export interface UserSettings {
  musicVolume: number;
  sfxVolume: number;
  preferredLanguage: string;
}

// ============================================
// Save Slot
// ============================================

export interface SaveSlot {
  id: string;
  metadata: SaveMetadata;
}

export interface SaveMetadata {
  characterName: string;
  characterId: string;
  playTimeSeconds: number;
  lastSaved: Timestamp;
  currentMapId: string;
  gameDay: number;
  season: string;
  year: number;
  gold: number;
  version: string;
}

// ============================================
// Save Data Documents
// ============================================

export interface CharacterSaveData {
  customization: CharacterCustomization | null;
  position: { x: number; y: number };
  currentMapId: string;
  currentMapSeed?: number;
}

export interface InventorySaveData {
  items: StoredItem[];
  albumPhotos?: StoredPhoto[];
  photoIds?: string[];
  tools: string[];
  slotOrder?: string[];
}

export interface FarmingSaveData {
  plots: FarmPlot[];
  currentTool: 'hoe' | 'seeds' | 'wateringCan' | 'hand';
  selectedSeed: string | null;
}

export interface CookingSaveData {
  recipeBookUnlocked: boolean;
  unlockedRecipes: string[];
  recipeProgress: Record<
    string,
    {
      recipeId: string;
      timesCooked: number;
      isMastered: boolean;
      unlockedAt: number;
    }
  >;
}

export interface MagicSaveData {
  magicBookUnlocked: boolean;
  currentLevel: 'novice' | 'journeyman' | 'master';
  unlockedRecipes: string[];
  recipeProgress: Record<
    string,
    {
      recipeId: string;
      timesBrewed: number;
      isMastered: boolean;
      unlockedAt: number;
    }
  >;
}

export interface FriendshipsSaveData {
  npcFriendships: NPCFriendship[];
}

export interface QuestsSaveData {
  [questId: string]: {
    started: boolean;
    completed: boolean;
    stage: number;
    data: Record<string, unknown>;
  };
}

export interface WorldSaveData {
  weather: 'clear' | 'rain' | 'snow' | 'fog' | 'mist' | 'storm' | 'cherry_blossoms';
  automaticWeather: boolean;
  weatherDriftSpeed: number;
  placedItems: PlacedItem[];
  deskContents: DeskContents[];
  forageCooldowns: Record<string, number>;
  appliedWallpapers?: Record<string, string>;
  /**
   * Quests, fruit trees and mini-games (utils/localProgress.ts). Lives here
   * because a document type of its own is rejected until the rules are deployed.
   */
  localProgress?: Record<string, string>;
  cutscenes: {
    completed: string[];
    lastSeasonTriggered?: string;
  };
  harvestFeast?: {
    celebratedYears: number[];
    lastKnownDay: number | null;
    contributedMealIds: string[];
    gatherStartedAt: number | null;
  };
  yule?: {
    celebratedYears: number[];
    lastKnownDay: number | null;
    startedAt: number | null;
    giftsClaimedLocally: string[];
  };
}

export interface StatsSaveData {
  gold: number;
  forestDepth: number;
  caveDepth: number;
  lavaDepth?: number;
  revealedLavaEntrances?: Record<string, { x: number; y: number }>;
  statusEffects: {
    feelingSick: boolean;
    stamina: number;
    maxStamina: number;
    lastStaminaUpdate: number;
  };
  wateringCan: {
    currentLevel: number;
  };
  movementEffect: {
    mode: 'floating' | 'flying';
    expiresAt: number;
  } | null;
  transformations: {
    isFairyForm: boolean;
    fairyFormExpiresAt: number | null;
  };
  activePotionEffects: Record<
    string,
    {
      startTime: number;
      expiresAt: number;
    }
  >;
  playerDisguise: {
    npcId: string;
    npcName: string;
    sprite: string;
    expiresAt: number;
  } | null;
  dailyResourceCollections: Record<
    string,
    {
      lastCollectedDay: number;
      collectionsToday: number;
    }
  >;
  gamesPlayed: number;
  totalPlayTime: number;
  mushroomsCollected: number;
}

export interface DecorationSaveData {
  craftedPaints: string[];
  paintings: Array<{
    id: string;
    name: string;
    imageUrl: string;
    storageKey: string;
    paintIds: string[];
    colours: string[];
    createdAt: number;
    isUploaded: boolean;
  }>;
  hasEasel: boolean;
}

export interface ConversationsSaveData {
  npcConversations: Record<
    string,
    {
      chatHistory: Array<{ role: string; content: string; timestamp: number }>;
      memories: Array<{
        id: string;
        content: string;
        category: string;
        importance: string;
        createdAt: number;
      }>;
      coreMemories: Array<{
        id: string;
        content: string;
        theme: string;
        createdAt: number;
      }>;
    }
  >;
}

// ============================================
// Diary Entries (Player's conversation journal)
// ============================================

/**
 * A diary entry summarising conversations with an NPC for a single game day.
 * Stored at: users/{userId}/diary/{npcId}_{totalDays}
 */
export interface DiaryEntryDoc {
  npcId: string;
  npcName: string;
  totalDays: number; // Game day (for grouping — one entry per NPC per day)
  season: string;
  day: number;
  year: number;
  summary: string; // AI-generated diary summary, or raw transcript fallback
  isAISummary: boolean; // Whether summary was AI-generated or raw transcript
  exchanges: number; // How many conversation exchanges contributed
  rawExchanges: string; // Concatenated raw text for re-summarising on update
  createdAt: number; // Real-world timestamp
  updatedAt: number; // Real-world timestamp
}

// ============================================
// Shared Data Types (Multi-player features)
// ============================================

/**
 * Conversation summary shared between players
 * Stored at: conversations/{npcId}/summaries/{summaryId}
 */
export interface SharedConversationSummary {
  npcId: string;
  npcName: string;
  topic: string; // e.g., "recipes", "village history", "farming tips"
  summary: string; // Brief summary of what was discussed
  contributorId: string; // Anonymous user ID (hashed)
  contributorName: string; // Display name or "A villager"
  timestamp: Timestamp;
  season: string;
  gameDay: number;
  sentiment: 'positive' | 'neutral' | 'curious' | 'helpful';
}

/**
 * World event shared between players
 * Stored at: sharedEvents/{eventId}
 */
export interface SharedWorldEvent {
  eventType: SharedEventType;
  title: string;
  description: string;
  contributorId: string; // Anonymous user ID (hashed)
  contributorName: string; // Display name or "A traveller"
  timestamp: Timestamp;
  location?: {
    mapId: string;
    mapName: string;
  };
  metadata?: Record<string, unknown>; // Event-specific data
}

export type SharedEventType =
  | 'discovery' // Found rare item, new area, etc.
  | 'achievement' // Milestone reached
  | 'seasonal' // Seasonal event participation
  | 'community' // Community goal progress
  | 'mystery' // Mysterious happenings
  | 'romance'; // Romance/relationship events

/**
 * Sync metadata for hybrid save system
 * Stored at: users/{userId}/syncMeta
 */
export interface SyncMetadata {
  lastLocalSave: number; // Timestamp of last localStorage save
  lastCloudSync: number; // Timestamp of last Firestore sync
  lastCloudSave: Timestamp; // Server timestamp of last cloud save
  deviceId: string; // Identifies which device last synced
  version: string; // Game version
}

// ============================================
// Firestore Path Helpers
// ============================================

export const FIRESTORE_PATHS = {
  // User profile is stored as the user document itself (2 segments: users/{userId})
  userProfile: (userId: string) => `users/${userId}`,
  // Sync metadata for hybrid save system
  syncMeta: (userId: string) => `users/${userId}/meta/sync`,
  // Saves are a subcollection under the user (4 segments: users/{userId}/saves/{slotId})
  userSaves: (userId: string) => `users/${userId}/saves`,
  saveSlot: (userId: string, slotId: string) => `users/${userId}/saves/${slotId}`,
  // Save data documents are in a subcollection under each save slot
  saveData: (userId: string, slotId: string, docType: string) =>
    `users/${userId}/saves/${slotId}/data/${docType}`,

  // Diary entries: users/{userId}/diary (3 segments = collection ref)
  userDiary: (userId: string) => `users/${userId}/diary`,
  diaryEntry: (userId: string, entryId: string) => `users/${userId}/diary/${entryId}`,

  // Shared data paths (multi-player features)
  // Conversations: conversations/{npcId}/summaries (3 segments = collection ref)
  sharedConversations: (npcId: string) => `conversations/${npcId}/summaries`,
  sharedConversationDoc: (npcId: string, summaryId: string) =>
    `conversations/${npcId}/summaries/${summaryId}`,
  // Events: sharedEvents (1 segment = collection ref)
  sharedEvents: () => `sharedEvents`,
  sharedEventDoc: (eventId: string) => `sharedEvents/${eventId}`,
} as const;

// Document types for save data
export type SaveDataDocType =
  | 'character'
  | 'inventory'
  | 'farming'
  | 'cooking'
  | 'magic'
  | 'friendships'
  | 'quests'
  | 'world'
  | 'stats'
  | 'decoration'
  | 'conversations';

export const SAVE_DATA_DOCS: SaveDataDocType[] = [
  'character',
  'inventory',
  'farming',
  'cooking',
  'magic',
  'friendships',
  'quests',
  'world',
  'stats',
  'decoration',
  'conversations',
];
