import React from 'react';
import { Composition } from 'remotion';
import { Video } from './Video';
import { FPS, DURATION } from './cues';
import { Lineup, TrembleCheck } from './FaceSheet';
// 1080x1920 at 30 fps: change these here if brand.json asks for another format
export const Root: React.FC = () => (
  <>
    <Composition id="Film" component={Video} durationInFrames={Math.round(DURATION * FPS)} fps={FPS} width={1080} height={1920} />
    {/* the character stills: the cast lineup and the shiver check (COMP=Lineup node tools/stills.mjs lineup 0) */}
    <Composition id="Lineup" component={Lineup} durationInFrames={1} fps={30} width={1800} height={1500} />
    <Composition id="TrembleCheck" component={TrembleCheck} durationInFrames={1} fps={30} width={1500} height={790} />
  </>
);
