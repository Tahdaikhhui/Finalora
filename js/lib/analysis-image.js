// Barrel re-export for tests/tooling only (Round 28). The Image Studio
// handlers in tools/image.js dynamically import the per-tool-group
// modules below on file pick, so opening the studio no longer ships
// every verdict/export builder; importing this barrel from app code
// would pull all four groups at once.
export * from './image-analysis-encode.js';
export * from './image-analysis-geometry.js';
export * from './image-analysis-inspect.js';
export * from './image-analysis-compose.js';
