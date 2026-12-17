import { Config } from '@remotion/cli/config';

// ANGLE uses the real GPU through Direct3D, which is far faster for WebGL than software rendering.
Config.setChromiumOpenGlRenderer('swangle');
Config.setBrowserExecutable('/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(92);
Config.setConcurrency(3);
Config.setDelayRenderTimeoutInMilliseconds(120000);
