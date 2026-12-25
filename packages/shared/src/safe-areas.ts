import type { PlatformPreset } from "./schemas.js";

/**
 * 1080x1920 vertical safe-area bounds modeled after social-media-skills/remotion-shorts-skill
 * so titles, callouts, and Hormozi captions never collide with platform UI overlays.
 */
export interface SafeAreaInsets {
  label: string;
  topPx: number;
  bottomPx: number;
  leftPx: number;
  rightPx: number;
  captionBandTopPx: number;
  captionBandBottomPx: number;
}

export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1920;

export const PLATFORM_SAFE_AREAS: Record<PlatformPreset, SafeAreaInsets> = {
  universal: {
    label: "Universal Safe Zone (Reels + Shorts + TikTok)",
    topPx: 220,
    bottomPx: 420,
    leftPx: 84,
    rightPx: 168,
    captionBandTopPx: 1120,
    captionBandBottomPx: 1460,
  },
  reels: {
    label: "Instagram Reels (1080×1920)",
    topPx: 210,
    bottomPx: 380,
    leftPx: 68,
    rightPx: 148,
    captionBandTopPx: 1140,
    captionBandBottomPx: 1490,
  },
  shorts: {
    label: "YouTube Shorts (1080×1920)",
    topPx: 180,
    bottomPx: 400,
    leftPx: 72,
    rightPx: 156,
    captionBandTopPx: 1130,
    captionBandBottomPx: 1470,
  },
  tiktok: {
    label: "TikTok Vertical (1080×1920)",
    topPx: 200,
    bottomPx: 440,
    leftPx: 80,
    rightPx: 170,
    captionBandTopPx: 1090,
    captionBandBottomPx: 1430,
  },
};

export function getSafeContentRect(preset: PlatformPreset = "universal") {
  const insets = PLATFORM_SAFE_AREAS[preset];
  return {
    x: insets.leftPx,
    y: insets.topPx,
    width: CANVAS_WIDTH - insets.leftPx - insets.rightPx,
    height: CANVAS_HEIGHT - insets.topPx - insets.bottomPx,
    insets,
  };
}
