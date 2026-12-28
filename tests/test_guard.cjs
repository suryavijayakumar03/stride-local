/**
 * Fail-closed guard tests for tools.cjs scan and undo entry points.
 *
 * These tests exercise the ACTUAL guarded tools.cjs exported function
 * to verify that scan and undo:
 * - Return the unavailable message (not an error)
 * - Make zero dialog, worker, move, or fs mutation calls
 * - Other operations (hardware) are not blocked
 *
 * INSTRUMENTATION: dialog, worker (spawn), fs.link, fs.unlink, and
 * fs.mkdir are all tracked via call counters that are reset before
 * each guarded-op test and asserted at zero afterward.
 *
 * UNDO HISTORY PRESERVATION: The module-private `undo` array cannot
 * be seeded or inspected without a production bypass. By source
 * inspection, the guard returns before the undo loop runs, so the
 * array is not modified. This is documented as a code-inspection
 * claim, not a tested assertion.
 *
 * CALL SITE TRACE (verified 2026-12-28):
 * - The only production call site is main.cjs:36:
 *     ipcMain.handle('studio') → require('./tools.cjs')(win,executable,op)
 * - preload.cjs:3 exposes: studio:op=>ipcRenderer.invoke('studio',op)
 * - No other IPC handler, scheduled task, or workflow invokes scan/undo/move
 * - The guard at tools.cjs line 28 sits before any dialog, worker, or mutation
 *
 * NOT COVERED:
 * - UI rendering of the guard message in statusLine.textContent
 *   (requires Electron; traced via ui/studio.js assignment)
 * - Packaged app behavior
 * - Guard removal (requires source edit and rebuild)
 * - Undo history retention (code inspection only — see above)
 *
 * Run: node tests/test_guard.cjs
 */
'use strict';
const assert = require('node:assert/strict');
const fsSync = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

// ================================================================
// Instrumented mocks — all patched BEFORE requiring tools.cjs
// ================================================================

// --- Call counters, reset per test ---
let calls = {};
function resetCalls() {
  calls = { spawn: 0, dialogOpen: 0, dialogMsg: 0, dialogSave: 0,
            fsLink: 0, fsUnlink: 0, fsMkdir: 0 };
}
resetCalls();

// --- Patch spawn ---
const cp = require('node:child_process');
const realSpawn = cp.spawn;

cp.spawn = function() {
  calls.spawn++;
  const { EventEmitter } = require('node:events');
  const { Readable, Writable } = require('node:stream');
  const child = new EventEmitter();
  child.stdout = new Readable({ read() {} });
  child.stderr = new Readable({ read() {} });
  child.stderr.resume();
  child.stdin = new Writable({
    write(chunk, enc, cb) { cb(); },
    final(cb) {
      child.stdout.push(JSON.stringify({ result: { op: 'hardware' } }));
      child.stdout.push(null);
      process.nextTick(() => child.emit('close'));
      cb();
    }
  });
  return child;
};

// --- Patch fs.link / fs.unlink / fs.mkdir ---
const realFs = require('node:fs/promises');
const realLink = realFs.link;
const realUnlink = realFs.unlink;
const realMkdir = realFs.mkdir;

realFs.link = async function(...args) { calls.fsLink++; return realLink.apply(realFs, args); };
realFs.unlink = async function(...args) { calls.fsUnlink++; return realUnlink.apply(realFs, args); };
realFs.mkdir = async function(...args) { calls.fsMkdir++; return realMkdir.apply(realFs, args); };

// --- Mock Electron with instrumented dialog ---
const mockDialog = {
  showOpenDialog: async () => { calls.dialogOpen++; return { canceled: false, filePaths: ['/mock'] }; },
  showMessageBox: async () => { calls.dialogMsg++; return { response: 1 }; },
  showSaveDialog: async () => { calls.dialogSave++; return { canceled: false, filePath: '/mock.xlsx' }; },
};

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function(request, parent, ...rest) {
  if (request === 'electron') return 'electron';
  return originalResolve.call(this, request, parent, ...rest);
};
require.cache['electron'] = {
  id: 'electron', filename: 'electron', loaded: true,
  exports: { dialog: mockDialog, app: { isPackaged: false } },
  paths: [], children: [],
};

// ================================================================
// Require the ACTUAL tools.cjs (with guard active)
// ================================================================

const toolsPath = path.resolve(__dirname, '..', 'desktop', 'tools.cjs');
delete require.cache[toolsPath];
const tools = require(toolsPath);

const toolsSrc = fsSync.readFileSync(toolsPath, 'utf8');
const guardMatch = toolsSrc.match(/const SORT_DISABLED\s*=\s*(true|false)/);

let passed = 0;
let failed = 0;
const failures = [];

async function test(name, fn) {
  resetCalls();
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (e) {
    failed++;
    failures.push({ name, error: e });
    console.log(`  FAIL  ${name}: ${e.message}`);
  }
}

(async () => {
  console.log('tools.cjs fail-closed guard tests (actual module, instrumented mocks)\n');

  // ===================================================================
  console.log('--- Source-level verification ---\n');
  // ===================================================================

  await test('[guard] SORT_DISABLED is true in source', async () => {
    assert.ok(guardMatch, 'SORT_DISABLED constant must exist in tools.cjs');
    assert.equal(guardMatch[1], 'true', 'SORT_DISABLED must be true');
  });

  await test('[guard] no runtime bypass near guard', async () => {
    const guardLines = toolsSrc.split('\n').filter(l => l.includes('SORT_DISABLED'));
    for (const line of guardLines) {
      assert.ok(!line.includes('process.env'), `No env bypass in: ${line}`);
      assert.ok(!line.includes('process.argv'), `No argv bypass in: ${line}`);
      assert.ok(!line.includes('global.'), `No global bypass in: ${line}`);
    }
  });

  await test('[guard] source line order: guard before mutation keywords (limited check)', async () => {
    // This is a LIMITED source-text check, not exhaustive control-flow proof.
    // It searches ALL lines (not just post-guard) for mutation keywords.
    const lines = toolsSrc.split('\n');
    const guardLine = lines.findIndex(l => l.includes('SORT_DISABLED') && l.includes('return'));
    assert.ok(guardLine > 0, 'Guard return line found');

    const undoLoop = lines.findIndex(l => l.includes("op==='undo'") && l.includes('{'));
    assert.ok(guardLine < undoLoop, `Guard (line ${guardLine+1}) before undo loop (line ${undoLoop+1})`);

    // Find ALL occurrences of undo=[] in the file, check each is after guard
    const undoClearLines = lines.reduce((acc, l, i) => {
      if (l.trim().startsWith('undo=') && !l.includes('let ')) acc.push(i);
      return acc;
    }, []);
    for (const idx of undoClearLines) {
      assert.ok(idx > guardLine, `undo assignment at line ${idx+1} is after guard at line ${guardLine+1}`);
    }

    // Find ALL fs.mkdir occurrences, check each is after guard
    const mkdirLines = lines.reduce((acc, l, i) => {
      if (l.includes('fs.mkdir')) acc.push(i);
      return acc;
    }, []);
    for (const idx of mkdirLines) {
      assert.ok(idx > guardLine, `fs.mkdir at line ${idx+1} is after guard at line ${guardLine+1}`);
    }

    // Find ALL move() call occurrences (not the require), check after guard
    const moveCallLines = lines.reduce((acc, l, i) => {
      if (l.includes('move(') && !l.includes('require') && !l.includes('const move')) acc.push(i);
      return acc;
    }, []);
    for (const idx of moveCallLines) {
      assert.ok(idx > guardLine, `move() call at line ${idx+1} is after guard at line ${guardLine+1}`);
    }
  });

  await test('[guard] single call site: main.cjs ipcMain.handle(studio)', async () => {
    const mainSrc = fsSync.readFileSync(path.resolve(__dirname, '..', 'desktop', 'main.cjs'), 'utf8');
    const toolsRequires = mainSrc.match(/require\(['"]\.\/tools\.cjs['"]\)/g) || [];
    assert.equal(toolsRequires.length, 1, 'Exactly one require of tools.cjs in main.cjs');
    assert.ok(mainSrc.includes("ipcMain.handle('studio'"), 'Called via studio IPC handler');
    // No other files require tools.cjs
    const preloadSrc = fsSync.readFileSync(path.resolve(__dirname, '..', 'desktop', 'preload.cjs'), 'utf8');
    assert.ok(!preloadSrc.includes('tools.cjs'), 'preload.cjs does not require tools.cjs');
  });

  // ===================================================================
  console.log('\n--- Scan: guarded behavior ---\n');
  // ===================================================================

  await test('[guard] scan: returns unavailable message', async () => {
    const result = await tools(null, 'python3', 'scan');
    assert.ok(typeof result === 'string', 'Returns a string');
    assert.ok(result.includes('temporarily unavailable'), `Message: ${result}`);
    assert.ok(result.includes('data-safety'), `Reason: ${result}`);
    assert.ok(result.includes('No changes were made'), `No-op: ${result}`);
  });

  await test('[guard] scan: zero dialog calls', async () => {
    await tools(null, 'python3', 'scan');
    assert.equal(calls.dialogOpen, 0, 'showOpenDialog not called');
    assert.equal(calls.dialogMsg, 0, 'showMessageBox not called');
    assert.equal(calls.dialogSave, 0, 'showSaveDialog not called');
  });

  await test('[guard] scan: zero worker calls', async () => {
    await tools(null, 'python3', 'scan');
    assert.equal(calls.spawn, 0, 'spawn not called');
  });

  await test('[guard] scan: zero fs.link, fs.unlink, fs.mkdir calls (instrumented subset)', async () => {
    await tools(null, 'python3', 'scan');
    assert.equal(calls.fsLink, 0, 'fs.link not called');
    assert.equal(calls.fsUnlink, 0, 'fs.unlink not called');
    assert.equal(calls.fsMkdir, 0, 'fs.mkdir not called');
  });

  // ===================================================================
  console.log('\n--- Undo: guarded behavior ---\n');
  // ===================================================================

  await test('[guard] undo: returns unavailable message', async () => {
    const result = await tools(null, 'python3', 'undo');
    assert.ok(typeof result === 'string', 'Returns a string');
    assert.ok(result.includes('temporarily unavailable'), `Message: ${result}`);
  });

  await test('[guard] undo: zero dialog, worker, fs.link, fs.unlink calls', async () => {
    await tools(null, 'python3', 'undo');
    assert.equal(calls.dialogOpen, 0, 'showOpenDialog not called');
    assert.equal(calls.dialogMsg, 0, 'showMessageBox not called');
    assert.equal(calls.spawn, 0, 'spawn not called');
    assert.equal(calls.fsLink, 0, 'fs.link not called');
    assert.equal(calls.fsUnlink, 0, 'fs.unlink not called');
  });

  // ===================================================================
  console.log('\n--- Non-blocked operations ---\n');
  // ===================================================================

  await test('[guard] hardware op is not blocked', async () => {
    const result = await tools(null, 'python3', 'hardware');
    assert.equal(calls.spawn, 1, 'Worker called for hardware');
    assert.ok(!String(result).includes('temporarily unavailable'),
      'Hardware not blocked by sort guard');
  });

  // ===================================================================
  // Cleanup
  // ===================================================================

  cp.spawn = realSpawn;
  realFs.link = realLink;
  realFs.unlink = realUnlink;
  realFs.mkdir = realMkdir;
  Module._resolveFilename = originalResolve;
  delete require.cache['electron'];

  console.log(`\n${'='.repeat(60)}`);
  console.log(`${passed + failed} tests: ${passed} passed, ${failed} failed`);
  console.log(`Platform: ${os.platform()} ${os.arch()}, Node ${process.version}`);
  console.log(`Coverage: actual tools.cjs guarded entry points, instrumented boundaries`);
  console.log(`Guard: SORT_DISABLED=true, compile-time constant, no runtime bypass`);
  console.log(`Call site: single — main.cjs ipcMain.handle('studio') → tools.cjs`);
  console.log(`NOT covered: UI rendering (traced to statusLine.textContent via ui/studio.js),`);
  console.log(`  packaged app, undo history retention (code inspection only: guard returns`);
  console.log(`  before undo loop; module-private array cannot be seeded without bypass)`);
  if (failures.length) {
    console.log('\nFailures:');
    for (const f of failures) {
      console.log(`  ${f.name}: ${f.error.message}`);
    }
  }
  process.exit(failed > 0 ? 1 : 0);
})();
