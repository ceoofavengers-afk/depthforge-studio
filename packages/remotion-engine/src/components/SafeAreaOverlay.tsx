import React from "react";
import { PLATFORM_SAFE_AREAS, type PlatformPreset } from "@depthforge/shared";

/**
 * Toggleable safe-area guide matching social-media-skills/remotion-shorts-skill
 * (Reels / Shorts / TikTok chrome exclusion zones).
 */
export const SafeAreaOverlay: React.FC<{ platform: PlatformPreset }> = ({ platform }) => {
  const insets = PLATFORM_SAFE_AREAS[platform];

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 80,
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
      }}
    >
      {/* Top unsafe band */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: insets.topPx,
          background: "rgba(244, 63, 94, 0.10)",
          borderBottom: "2px dashed rgba(244, 63, 94, 0.65)",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          paddingBottom: 14,
          color: "rgba(255, 228, 230, 0.9)",
          fontSize: 22,
          letterSpacing: "0.08em",
        }}
      >
        TOP CHROME EXCLUSION ({insets.topPx}px)
      </div>

      {/* Bottom unsafe band */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: insets.bottomPx,
          background: "rgba(244, 63, 94, 0.10)",
          borderTop: "2px dashed rgba(244, 63, 94, 0.65)",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "center",
          paddingTop: 14,
          color: "rgba(255, 228, 230, 0.9)",
          fontSize: 22,
          letterSpacing: "0.08em",
        }}
      >
        CAPTION / HANDLE UI ({insets.bottomPx}px)
      </div>

      {/* Right action rail */}
      <div
        style={{
          position: "absolute",
          top: insets.topPx,
          bottom: insets.bottomPx,
          right: 0,
          width: insets.rightPx,
          background: "rgba(245, 158, 11, 0.08)",
          borderLeft: "2px dashed rgba(245, 158, 11, 0.6)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: 34,
          paddingBottom: 42,
        }}
      >
        {["LIKE", "CMT", "SHR", "SND"].map((label) => (
          <div
            key={label}
            style={{
              width: 72,
              height: 72,
              borderRadius: "50%",
              border: "2px solid rgba(255,255,255,0.45)",
              background: "rgba(12,13,16,0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "rgba(255,255,255,0.75)",
              fontSize: 16,
              fontWeight: 700,
            }}
          >
            {label}
          </div>
        ))}
      </div>

      {/* Safe caption band indicator */}
      <div
        style={{
          position: "absolute",
          left: insets.leftPx,
          right: insets.rightPx,
          top: insets.captionBandTopPx,
          height: insets.captionBandBottomPx - insets.captionBandTopPx,
          border: "2px solid rgba(34, 211, 238, 0.55)",
          background: "rgba(34, 211, 238, 0.05)",
          borderRadius: 16,
          padding: 12,
          color: "rgba(165, 243, 252, 0.9)",
          fontSize: 18,
          letterSpacing: "0.06em",
        }}
      >
        SAFE CAPTION BAND · {platform.toUpperCase()}
      </div>
    </div>
  );
};
