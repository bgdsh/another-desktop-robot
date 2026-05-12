/**
 * Jest global setup - polyfill fetch for Node test environment.
 */

if (typeof globalThis.fetch === 'undefined') {
  // Node 18+ has fetch built-in; older versions would need a polyfill.
  // This file ensures the test environment is ready.
}

// Increase default timeout for integration tests hitting real APIs.
jest.setTimeout(30000);
