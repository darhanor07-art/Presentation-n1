import React from 'react';
import { Composition } from 'remotion';
import { SetTest } from './SetTest';
// 1080x1920 (300 frames so a few can be timed; stills render frame 0): the camera, time, set and palette come from inputProps (see SetTest.tsx)
export const SetRoot: React.FC = () => (
  <Composition id="SetTest" component={SetTest} durationInFrames={300} fps={30} width={1080} height={1920} />
);
