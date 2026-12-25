import React from "react";
import { Composition, type CalculateMetadataFunction } from "remotion";
import { CANVAS_HEIGHT, CANVAS_WIDTH, DEMO_STORYBOARD, type Storyboard } from "@depthforge/shared";
import { ShortVideo25D, type ShortVideo25DProps } from "./compositions/ShortVideo25D.js";

type CompProps = ShortVideo25DProps & Record<string, unknown>;

const makeMetadataCalculator =
  (fps: 30 | 60): CalculateMetadataFunction<CompProps> =>
  ({ props }) => {
    const sb = props.storyboard as Storyboard;
    const totalSec = sb.scenes.reduce((sum, s) => sum + s.durationSec, 0);
    return {
      durationInFrames: Math.max(fps, Math.round(totalSec * fps)),
      fps,
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
    };
  };

/**
 * Remotion Studio & Headless CLI Root registering 1080x1920 @ 30fps and 60fps compositions.
 */
export const RemotionRoot: React.FC = () => {
  const defaultProps: CompProps = {
    storyboard: DEMO_STORYBOARD,
    words: DEMO_STORYBOARD.words,
    showSafeAreas: false,
    renderMode: "auto",
  };

  return (
    <>
      <Composition<any, CompProps>
        id="ShortVideo25D-30fps"
        component={ShortVideo25D as React.FC<CompProps>}
        durationInFrames={Math.round(DEMO_STORYBOARD.totalDurationSec * 30)}
        fps={30}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        defaultProps={defaultProps}
        calculateMetadata={makeMetadataCalculator(30)}
      />
      <Composition<any, CompProps>
        id="ShortVideo25D-60fps"
        component={ShortVideo25D as React.FC<CompProps>}
        durationInFrames={Math.round(DEMO_STORYBOARD.totalDurationSec * 60)}
        fps={60}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        defaultProps={defaultProps}
        calculateMetadata={makeMetadataCalculator(60)}
      />
    </>
  );
};
