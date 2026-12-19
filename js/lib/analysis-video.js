// Barrel re-export for tests/tooling only (Round 30). The Video
// Studio handlers in tools/video.js dynamically import the
// per-tool-group modules below on file pick or tool open (V11), so
// opening the studio no longer ships every verdict/export builder;
// importing this barrel from app code would pull all five groups
// at once.
export * from './video-analysis-inspect.js';
export * from './video-analysis-geometry.js';
export * from './video-analysis-frames.js';
export * from './video-analysis-encode.js';
export * from './video-analysis-overlay.js';
