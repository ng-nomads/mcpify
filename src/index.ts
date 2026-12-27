/**
 * The programmatic API of mcpify: collect a library model, or make a server.
 */
export { collectLibrary, type CollectOptions } from './collect/collect-library.js';
export { createServer, startStdioServer } from './server/create-server.js';
export { writeUsage } from './usage/write-usage.js';
export { isExampleOf } from './model/item-id.js';
export { SCHEMA_VERSION } from './model/library-model.js';
export type { ApiItem, Example, DocPage, LibraryModel, SignalMember, SourceName, SourceReport, TemplateContextProperty, TemplateSlot } from './model/library-model.js';
