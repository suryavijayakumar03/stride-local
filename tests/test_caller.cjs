/**
 * HISTORICAL PRE-GUARD EVIDENCE — recorded before SORT_DISABLED=true.
 *
 * These tests exercise the REAL tools.cjs module's scan and undo code
 * paths by injecting mock Electron and worker boundaries BEFORE the
 * module is required. They were written and run BEFORE the fail-closed
 * guard was added to tools.cjs.
 *
 * STATUS: With SORT_DISABLED=true in production tools.cjs, scan and undo
 * return the unavailable message before reaching the code paths these tests
 * cover. These tests therefore NO LONGER EXERCISE the mutation paths in the
 * guarded tree. They are retained as evidence of pre-guard behavior and
 * the bugs found/fixed (undo loop continuation past MOVE_PARTIAL, dropped
 * unprocessed entries).
 *
 * ALL SIX TESTS (including the harness wiring test) are UNCONDITIONALLY
 * SKIPPED. The skip is explicit and unconditional — it does not rely on
 * source-string detection of the guard. No production bypass is added.
 *
 * PRE-GUARD RESULTS (historical, 28 Dec 2026):
 *   node tests/test_caller.cjs → 6 tests: 6 passed, 0 failed, EXIT_CODE=0
 *
 * COVERAGE (when guard is off — not current production):
 * - The actual exported function from desktop/tools.cjs
 * - Its wiring to desktop/move.cjs via require('./move.cjs')
 * - Forward scan loop: undo accumulation, stop on MOVE_PARTIAL, path reporting
 * - Undo loop: success removal, skip retention, quarantine of partial failures,
 *   stop on MOVE_PARTIAL with unprocessed entries retained
 * - All with synthetic temp files. No real user files touched.
 *
 * NOT COVERED:
 * - Real Electron dialogs (mocked to auto-approve)
 * - Real Python worker (mocked to return synthetic scan results)
 * - Packaged app paths, Windows, TOCTOU races
 * - Already-running instances with old module code loaded in memory
 *
 * Run: node tests/test_caller.cjs
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

// ================================================================
// STEP 1: Patch child_process.spawn BEFORE requiring tools.cjs.
// tools.cjs does: const {spawn}=require('node:child_process')
// Destructuring reads cp.spawn at require() time, so we must
// replace it on the exports object before that require() runs.
// ================================================================

const cp = require('node:child_process');
const realSpawn = cp.spawn;
let nextWorkerResult = null;
let workerCalled = false;

function mockSpawnFn() {
  workerCalled = true;
  const { EventEmitter } = require('node:events');
  const { Readable, Writable } = require('node:stream');
  const child = new EventEmitter();
  child.stdout = new Readable({ read() {} });
  child.stderr = new Readable({ read() {} });
  child.stderr.resume();
  child.stdin = new Writable({
    write(chunk, enc, cb) { cb(); },
    final(cb) {
      const payload = JSON.stringify({ result: nextWorkerResult });
      child.stdout.push(payload);
      child.stdout.push(null);
      process.nextTick(() => child.emit('close'));
      cb();
    }
  });
  return child;
}

// CRITICAL: set this BEFORE requiring tools.cjs
cp.spawn = mockSpawnFn;

// ================================================================
// STEP 2: Mock Electron before requiring tools.cjs
// ================================================================

const mockDialog = {
  showOpenDialog: async () => ({ canceled: false, filePaths: ['/mock'] }),
  showMessageBox: async () => ({ response: 1 }),
  showSaveDialog: async () => ({ canceled: false, filePath: '/mock.xlsx' }),
};
const mockApp = { isPackaged: false };

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function(request, parent, ...rest) {
  if (request === 'electron') return 'electron';
  return originalResolve.call(this, request, parent, ...rest);
};
require.cache['electron'] = {
  id: 'electron', filename: 'electron', loaded: true,
  exports: { dialog: mockDialog, app: mockApp }, paths: [], children: [],
};

// ================================================================
// STEP 3: Now require the ACTUAL tools.cjs.
// It captures our mocked spawn and electron at load time.
// ================================================================

const toolsPath = path.resolve(__dirname, '..', 'desktop', 'tools.cjs');
delete require.cache[toolsPath];
const tools = require(toolsPath);

// Keep real fs.unlink for fault injection/restoration
const realFs = require('node:fs/promises');
const realUnlink = realFs.unlink;

let tmpDir;
let passed = 0;
let failed = 0;
const failures = [];

async function setup() {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'stride-caller-test-'));
}
async function teardown() {
  if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
  cp.spawn = realSpawn;
  Module._resolveFilename = originalResolve;
  delete require.cache['electron'];
}

function slug(name) {
  return name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
}

async function test(name, fn) {
  const dir = path.join(tmpDir, slug(name));
  await fs.mkdir(dir, { recursive: true });
  workerCalled = false;
  try {
    await fn(dir);
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (e) {
    failed++;
    failures.push({ name, error: e });
    console.log(`  FAIL  ${name}: ${e.message}`);
  }
  // Restore unlink after each test in case of fault injection
  realFs.unlink = realUnlink;
}

function makeScanResult(moves, duplicates) {
  return { moves, duplicates: duplicates || [] };
}

// ====================================================================
// All scan/undo caller tests are UNCONDITIONALLY SKIPPED.
//
// These tests exercised the scan and undo code paths that are now
// blocked by the fail-closed guard (SORT_DISABLED=true) in tools.cjs.
// They are retained as HISTORICAL PRE-GUARD EVIDENCE of the bugs
// found and fixed (undo loop continuation past MOVE_PARTIAL, dropped
// unprocessed entries), not as final-tree coverage.
//
// Behavioral coverage of the guarded entry points is in test_guard.cjs.
//
// The fixtures and assertions below are preserved verbatim so they can
// be re-enabled if the guard is ever lifted after a validated safe
// design is implemented. No production bypass is added.
// ====================================================================

const SKIP_REASON = 'SKIP — historical pre-guard evidence only; sort/undo paths are guarded in final tree';

const skippedTests = [
  '[harness] mock spawn is wired to tools.cjs worker',
  '[caller] scan: successful moves recorded in undo',
  '[caller] scan: MOVE_PARTIAL stops batch, preserves prior undo',
  '[caller] undo: successful restores removed, skips retained',
  '[caller] undo: MOVE_PARTIAL quarantined, not in pending',
  '[caller] undo: 3-entry — success, partial, unprocessed retained',
];

(async () => {
  console.log('tools.cjs caller tests — ALL SKIPPED (pre-guard historical evidence)\n');
  console.log('  Sort/undo code paths are blocked by the fail-closed guard.');
  console.log('  These tests do NOT constitute final-tree coverage.');
  console.log('  Behavioral guard tests are in test_guard.cjs.\n');

  let skipped = 0;
  for (const name of skippedTests) {
    skipped++;
    console.log(`  SKIP  ${name}`);
    console.log(`        ${SKIP_REASON}`);
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log(`${skippedTests.length} tests: 0 passed, 0 failed, ${skipped} skipped`);
  console.log(`Platform: ${os.platform()} ${os.arch()}, Node ${process.version}`);
  console.log(`Status: HISTORICAL PRE-GUARD EVIDENCE — not final-tree coverage`);
  console.log(`Pre-guard results (28 Dec 2026): 6 passed, 0 failed, EXIT_CODE=0`);
  console.log(`Guard tests (final tree): see test_guard.cjs`);
  console.log(`\nHistorical test fixtures and assertions are preserved below`);
  console.log(`this skip block in the source file for future re-enablement.`);
  process.exit(0);
})();

// ====================================================================
// HISTORICAL FIXTURES AND ASSERTIONS — preserved verbatim, not executed.
// To re-enable: remove the skip block above and uncomment the block
// below ONLY after the fail-closed guard is lifted following a validated
// safe move() design. Do not add a production bypass.
// ====================================================================

/*  --- HISTORICAL PRE-GUARD TESTS (do not uncomment without resolving A-018) ---

async function runHistoricalTests() {
  await setup();

  await test('[harness] mock spawn is wired to tools.cjs worker', async (dir) => {
    const src = path.join(dir, 'a.txt');
    await fs.writeFile(src, 'test');
    const info = fsSync.lstatSync(src, { bigint: true });
    const dst = path.join(dir, 'txt', 'a.txt');

    nextWorkerResult = makeScanResult([
      [src, dst, Number(info.mtimeNs), Number(info.size)],
    ]);
    mockDialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dir] });

    await tools(null, 'python3', 'scan');
    assert.ok(workerCalled, 'Mock spawn must have been called by tools.cjs worker()');
  });

  console.log('\n--- Forward scan: undo accumulation and partial failure ---\n');

  await test('[caller] scan: successful moves recorded in undo', async (dir) => {
    const srcA = path.join(dir, 'a.txt');
    const srcB = path.join(dir, 'b.txt');
    const dstA = path.join(dir, 'txt', 'a.txt');
    const dstB = path.join(dir, 'txt', 'b.txt');
    await fs.writeFile(srcA, 'aaa');
    await fs.writeFile(srcB, 'bbb');
    const infoA = fsSync.lstatSync(srcA, { bigint: true });
    const infoB = fsSync.lstatSync(srcB, { bigint: true });

    nextWorkerResult = makeScanResult([
      [srcA, dstA, Number(infoA.mtimeNs), Number(infoA.size)],
      [srcB, dstB, Number(infoB.mtimeNs), Number(infoB.size)],
    ]);
    mockDialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dir] });

    const result = await tools(null, 'python3', 'scan');
    assert.ok(workerCalled, 'Mock worker must be called');
    assert.ok(result.includes('Moved 2 of 2'), `Expected 'Moved 2 of 2', got: ${result}`);
    assert.ok(!fsSync.existsSync(srcA), 'source a.txt removed');
    assert.ok(!fsSync.existsSync(srcB), 'source b.txt removed');
    assert.ok(fsSync.existsSync(dstA), 'a.txt at destination');
    assert.ok(fsSync.existsSync(dstB), 'b.txt at destination');

    const undoResult = await tools(null, 'python3', 'undo');
    assert.ok(undoResult.includes('Restored 2'), `Undo: ${undoResult}`);
    assert.ok(fsSync.existsSync(srcA), 'a.txt restored');
    assert.ok(fsSync.existsSync(srcB), 'b.txt restored');
  });

  await test('[caller] scan: MOVE_PARTIAL stops batch, preserves prior undo', async (dir) => {
    const srcA = path.join(dir, 'a.txt');
    const srcB = path.join(dir, 'b.txt');
    const srcC = path.join(dir, 'c.txt');
    const dstA = path.join(dir, 'txt', 'a.txt');
    const dstB = path.join(dir, 'txt', 'b.txt');
    const dstC = path.join(dir, 'txt', 'c.txt');
    await fs.writeFile(srcA, 'aaa');
    await fs.writeFile(srcB, 'bbb');
    await fs.writeFile(srcC, 'ccc');
    const infoA = fsSync.lstatSync(srcA, { bigint: true });
    const infoB = fsSync.lstatSync(srcB, { bigint: true });
    const infoC = fsSync.lstatSync(srcC, { bigint: true });

    nextWorkerResult = makeScanResult([
      [srcA, dstA, Number(infoA.mtimeNs), Number(infoA.size)],
      [srcB, dstB, Number(infoB.mtimeNs), Number(infoB.size)],
      [srcC, dstC, Number(infoC.mtimeNs), Number(infoC.size)],
    ]);
    mockDialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dir] });

    let unlinkCount = 0;
    realFs.unlink = async function(p) {
      unlinkCount++;
      if (unlinkCount === 2) {
        const err = new Error('EACCES: permission denied');
        err.code = 'EACCES';
        throw err;
      }
      return realUnlink.call(realFs, p);
    };

    const result = await tools(null, 'python3', 'scan');
    realFs.unlink = realUnlink;

    assert.ok(workerCalled, 'Mock worker must be called');
    assert.ok(result.includes('Moved 1 of 3'), `Expected 'Moved 1 of 3', got: ${result}`);
    assert.ok(fsSync.existsSync(srcC), 'c.txt untouched — batch stopped before it');
    assert.ok(result.includes('manual inspection'), `Missing path report: ${result}`);
    assert.ok(result.includes(srcB) || result.includes('b.txt'), `Missing source: ${result}`);

    const undoResult = await tools(null, 'python3', 'undo');
    assert.ok(undoResult.includes('Restored 1'), `Undo should restore 1: ${undoResult}`);
    assert.ok(fsSync.existsSync(srcA), 'a.txt restored by undo');
  });

  console.log('\n--- Undo: success removal, skip retention, quarantine ---\n');

  await test('[caller] undo: successful restores removed, skips retained', async (dir) => {
    const srcA = path.join(dir, 'a.txt');
    const srcB = path.join(dir, 'b.txt');
    const dstA = path.join(dir, 'txt', 'a.txt');
    const dstB = path.join(dir, 'txt', 'b.txt');
    await fs.writeFile(srcA, 'aaa');
    await fs.writeFile(srcB, 'bbb');
    const infoA = fsSync.lstatSync(srcA, { bigint: true });
    const infoB = fsSync.lstatSync(srcB, { bigint: true });

    nextWorkerResult = makeScanResult([
      [srcA, dstA, Number(infoA.mtimeNs), Number(infoA.size)],
      [srcB, dstB, Number(infoB.mtimeNs), Number(infoB.size)],
    ]);
    mockDialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dir] });
    await tools(null, 'python3', 'scan');

    await fs.writeFile(dstB, 'user edited this');

    const result = await tools(null, 'python3', 'undo');
    assert.ok(result.includes('Restored 1'), `Expected 1 restored: ${result}`);
    assert.ok(result.includes('Skipped 1'), `Expected 1 skipped: ${result}`);
    assert.ok(fsSync.existsSync(srcA), 'a.txt restored');
    assert.ok(fsSync.existsSync(dstB), 'b.txt stays at destination (user-edited)');
    assert.equal(await fs.readFile(dstB, 'utf8'), 'user edited this');

    const result2 = await tools(null, 'python3', 'undo');
    assert.ok(result2.includes('Restored 0'), `Second undo: ${result2}`);
    assert.ok(result2.includes('Skipped 1'), `Still skipped: ${result2}`);
  });

  await test('[caller] undo: MOVE_PARTIAL quarantined, not in pending', async (dir) => {
    const srcA = path.join(dir, 'a.txt');
    const dstA = path.join(dir, 'txt', 'a.txt');
    await fs.writeFile(srcA, 'aaa');
    const infoA = fsSync.lstatSync(srcA, { bigint: true });

    nextWorkerResult = makeScanResult([
      [srcA, dstA, Number(infoA.mtimeNs), Number(infoA.size)],
    ]);
    mockDialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dir] });
    await tools(null, 'python3', 'scan');

    realFs.unlink = async function() {
      const err = new Error('EACCES: permission denied');
      err.code = 'EACCES';
      throw err;
    };

    const result = await tools(null, 'python3', 'undo');
    realFs.unlink = realUnlink;

    assert.ok(result.includes('Restored 0'), `Expected 0 restored: ${result}`);
    assert.ok(result.includes('manual inspection'), `Must report quarantine: ${result}`);
    const result2 = await tools(null, 'python3', 'undo');
    assert.ok(result2.includes('Restored 0'), `Second undo clean: ${result2}`);
    assert.ok(result2.includes('Skipped 0'), `No pending: ${result2}`);
    assert.ok(!result2.includes('manual inspection'), 'No re-quarantine');
  });

  await test('[caller] undo: 3-entry — success, partial, unprocessed retained', async (dir) => {
    const srcA = path.join(dir, 'a.txt');
    const srcB = path.join(dir, 'b.txt');
    const srcC = path.join(dir, 'c.txt');
    const dstA = path.join(dir, 'txt', 'a.txt');
    const dstB = path.join(dir, 'txt', 'b.txt');
    const dstC = path.join(dir, 'txt', 'c.txt');
    await fs.writeFile(srcA, 'aaa');
    await fs.writeFile(srcB, 'bbb');
    await fs.writeFile(srcC, 'ccc');
    const infoA = fsSync.lstatSync(srcA, { bigint: true });
    const infoB = fsSync.lstatSync(srcB, { bigint: true });
    const infoC = fsSync.lstatSync(srcC, { bigint: true });

    nextWorkerResult = makeScanResult([
      [srcA, dstA, Number(infoA.mtimeNs), Number(infoA.size)],
      [srcB, dstB, Number(infoB.mtimeNs), Number(infoB.size)],
      [srcC, dstC, Number(infoC.mtimeNs), Number(infoC.size)],
    ]);
    mockDialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dir] });
    await tools(null, 'python3', 'scan');

    let undoUnlinkCount = 0;
    realFs.unlink = async function(p) {
      undoUnlinkCount++;
      if (undoUnlinkCount === 2) {
        const err = new Error('EACCES: permission denied');
        err.code = 'EACCES';
        throw err;
      }
      return realUnlink.call(realFs, p);
    };

    const result = await tools(null, 'python3', 'undo');
    realFs.unlink = realUnlink;

    assert.ok(result.includes('Restored 1'), `Expected 1 restored: ${result}`);
    assert.ok(fsSync.existsSync(srcA), 'a.txt restored');
    assert.ok(result.includes('manual inspection'), `Must report quarantine: ${result}`);
    assert.ok(result.includes('Unprocessed: 1'), `Expected 1 unprocessed: ${result}`);
    assert.ok(fsSync.existsSync(dstC), 'c.txt still at destination (not attempted)');
    assert.ok(!fsSync.existsSync(srcC), 'c.txt not restored (unprocessed)');

    const result2 = await tools(null, 'python3', 'undo');
    assert.ok(result2.includes('Restored 1'), `Second undo restores c: ${result2}`);
    assert.ok(fsSync.existsSync(srcC), 'c.txt now restored');
  });

  await teardown();
  console.log(`\n${'='.repeat(60)}`);
  console.log(`${passed + failed} tests: ${passed} passed, ${failed} failed`);
  console.log(`Platform: ${os.platform()} ${os.arch()}, Node ${process.version}`);
  console.log(`Coverage: actual tools.cjs exported function, mocked Electron/worker`);
  console.log(`NOT covered: real Electron, packaged app, Python worker, TOCTOU races`);
  if (failures.length) {
    console.log('\nFailures:');
    for (const f of failures) {
      console.log(`  ${f.name}: ${f.error.message}`);
      if (f.error.stack) console.log(`    ${f.error.stack.split('\n').slice(1, 3).join('\n    ')}`);
    }
  }
  process.exit(failed > 0 ? 1 : 0);
}

--- END HISTORICAL PRE-GUARD TESTS --- */
