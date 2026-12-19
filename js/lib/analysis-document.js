// Barrel re-export for tests/tooling only (Round 29). The Document
// Studio handlers in tools/document.js dynamically import the
// per-tool-group modules below on file pick, so opening the studio no
// longer ships every verdict/export builder; importing this barrel
// from app code would pull all four groups at once.
export * from './document-analysis-pdf-ops.js';
export * from './document-analysis-inspect.js';
export * from './document-analysis-render.js';
export * from './document-analysis-records.js';
