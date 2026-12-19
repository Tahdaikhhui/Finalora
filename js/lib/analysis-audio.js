// Barrel re-export for tests/tooling only (Round 30). The Audio
// Studio handlers in tools/audio.js dynamically import the
// per-tool-group modules below on file pick, so opening the studio
// no longer ships every verdict/export builder; importing this
// barrel from app code would pull all four groups at once.
export * from './audio-analysis-inspect.js';
export * from './audio-analysis-levels.js';
export * from './audio-analysis-edit.js';
export * from './audio-analysis-report.js';
