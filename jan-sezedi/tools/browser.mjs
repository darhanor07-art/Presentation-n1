// The browser this container can run: Playwright's chrome-headless-shell, WebGL through SwiftShader ('swangle').
export const browserExecutable = process.env.REMOTION_CHROME || '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
export const chromiumOptions = { gl: process.env.REMOTION_GL || 'swangle' };
