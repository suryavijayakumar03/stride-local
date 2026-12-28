/**
 * Regression tests for desktop/move.cjs — the production module required by
 * desktop/tools.cjs for file sorting and undo.
 *
 * COVERAGE SCOPE:
 * - Section 1 tests require() the actual production module (desktop/move.cjs).
 *   This is the same code tools.cjs calls via require('./move.cjs').
 * - Section 2 tests replicate the caller loops from tools.cjs (undo: lines
 *   36-42, scan: lines 69-73) because tools.cjs itself requires Electron and
 *   cannot be loaded in a plain Node.js process. These are labeled
 *   "caller-replica" and test the interaction pattern, not the app wiring.
 *
 * WHAT IS NOT TESTED HERE:
 * - Electron integration: dialog prompts, BrowserWindow, app.isPackaged paths
 * - Packaged app: PyInstaller bundle, asar, path resolution inside .app/.exe
 * - Windows/NTFS: hard links may be unavailable or behave differently on FAT,
 *   exFAT, or network-mounted NTFS
 * - Network/remote filesystems: NFS, SMB, FUSE mounts
 * - Cross-device moves: fs.link() fails across mount points (EXDEV)
 * - TOCTOU windows: there is an inherent race between lstat, link, and unlink.
 *   Another process can modify, rename, or replace the file between any two of
 *   those calls. The stamp/size guard reduces but does not eliminate this.
 *   The symlink check on parent directories has the same race: a directory can
 *   be replaced with a symlink between the lstat and the link call. These
 *   Lock semantics and guarantees vary by platform, filesystem, operation
 *   and participants; cooperative locks (e.g. POSIX flock/fcntl) cannot
 *   protect against non-cooperating processes. No safe design for closing
 *   these races has been established or validated in this project.
 *   Note: the move.cjs partial-failure error reporting (MOVE_PARTIAL) aids
 *   diagnosis when unlink fails after link, but does not address the
 *   reproduced source-path TOCTOU data-loss race (see test_move_fault.cjs).
 *
 * Run: node tests/test_move.cjs
 * No dependencies beyond Node.js stdlib.
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Require the ACTUAL production module
const move = require('../desktop/move.cjs');

// Verify the require resolved to the expected file
const resolvedPath = require.resolve('../desktop/move.cjs');
const expectedPath = path.resolve(__dirname, '..', 'desktop', 'move.cjs');
assert.equal(
  path.normalize(resolvedPath), path.normalize(expectedPath),
  `move.cjs resolved to ${resolvedPath}, expected ${expectedPath}`
);

// Verify tools.cjs references move.cjs (wiring check)
const toolsSrc = fsSync.readFileSync(
  path.join(__dirname, '..', 'desktop', 'tools.cjs'), 'utf8'
);
assert.ok(
  toolsSrc.includes("require('./move.cjs')"),
  'tools.cjs must require ./move.cjs (production wiring check)'
);

let tmpDir;
let passed = 0;
let failed = 0;
const failures = [];

async function setup() {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'stride-move-test-'));
}

async function teardown() {
  async function fixPerms(dir) {
    try {
      await fs.chmod(dir, 0o755);
      for (const ent of await fs.readdir(dir, { withFileTypes: true })) {
        if (ent.isDirectory()) await fixPerms(path.join(dir, ent.name));
      }
    } catch {}
  }
  if (tmpDir) {
    await fixPerms(tmpDir);
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

async function test(name, fn) {
  const dir = path.join(tmpDir, name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80));
  await fs.mkdir(dir, { recursive: true });
  try {
    await fn(dir);
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (e) {
    failed++;
    failures.push({ name, error: e });
    console.log(`  FAIL  ${name}: ${e.message}`);
  }
}

function getStamp(filepath) {
  const info = fsSync.lstatSync(filepath, { bigint: true });
  return { stamp: Number(info.mtimeNs), size: Number(info.size) };
}

(async () => {
  console.log('move.cjs regression tests (production module via require)\n');
  await setup();

  // ===================================================================
  console.log('--- Section 1: Production move() via require("../desktop/move.cjs") ---\n');
  // ===================================================================

  await test('[move] collision: existing destination prevents overwrite', async (dir) => {
    const src = path.join(dir, 'src.txt');
    const dst = path.join(dir, 'dst.txt');
    await fs.writeFile(src, 'source');
    await fs.writeFile(dst, 'must survive');
    const { stamp, size } = getStamp(src);
    await assert.rejects(() => move(src, dst, stamp, size), /EEXIST|file already exists/i);
    assert.equal(await fs.readFile(src, 'utf8'), 'source');
    assert.equal(await fs.readFile(dst, 'utf8'), 'must survive');
  });

  await test('[move] guard: modified file rejected by stamp/size', async (dir) => {
    const src = path.join(dir, 'data.txt');
    const dst = path.join(dir, 'sub', 'data.txt');
    await fs.mkdir(path.join(dir, 'sub'));
    await fs.writeFile(src, 'original');
    const { stamp, size } = getStamp(src);
    await fs.writeFile(src, 'modified content changes size');
    await assert.rejects(() => move(src, dst, stamp, size), /File changed/);
    assert.ok(fsSync.existsSync(src), 'source must survive');
    assert.ok(!fsSync.existsSync(dst), 'destination must not be created');
  });

  await test('[move] guard: symlinked source parent rejected', async (dir) => {
    const realDir = path.join(dir, 'real');
    const linkDir = path.join(dir, 'link');
    await fs.mkdir(realDir);
    await fs.symlink(realDir, linkDir);
    const realSrc = path.join(realDir, 'file.txt');
    await fs.writeFile(realSrc, 'data');
    const { stamp, size } = getStamp(realSrc);
    const dst = path.join(dir, 'dst', 'file.txt');
    await fs.mkdir(path.join(dir, 'dst'));
    await assert.rejects(
      () => move(path.join(linkDir, 'file.txt'), dst, stamp, size),
      /Linked folder/
    );
  });

  await test('[move] guard: symlinked dest parent rejected', async (dir) => {
    const srcDir = path.join(dir, 'src');
    const realDst = path.join(dir, 'real_dst');
    const linkDst = path.join(dir, 'link_dst');
    await fs.mkdir(srcDir);
    await fs.mkdir(realDst);
    await fs.symlink(realDst, linkDst);
    const src = path.join(srcDir, 'file.txt');
    await fs.writeFile(src, 'data');
    const { stamp, size } = getStamp(src);
    await assert.rejects(
      () => move(src, path.join(linkDst, 'file.txt'), stamp, size),
      /Linked folder/
    );
  });

  await test('[move] gap: symlinked grandparent NOT detected (known limitation)', async (dir) => {
    // move() checks only the immediate parent of source and destination.
    // A symlinked grandparent is NOT detected. This test documents the gap.
    const realGrand = path.join(dir, 'real_grand');
    const linkGrand = path.join(dir, 'link_grand');
    await fs.mkdir(realGrand);
    await fs.symlink(realGrand, linkGrand);
    // Create a real subdirectory inside the symlinked grandparent
    const subDir = path.join(linkGrand, 'sub');
    await fs.mkdir(subDir);
    const src = path.join(subDir, 'file.txt');
    await fs.writeFile(src, 'data');
    const { stamp, size } = getStamp(src);
    const dstDir = path.join(dir, 'dst');
    await fs.mkdir(dstDir);
    const dst = path.join(dstDir, 'file.txt');
    // This SHOULD ideally be rejected but is NOT — the symlink is at
    // grandparent level, and move() only checks path.dirname(file).
    // The move succeeds, documenting the gap.
    await move(src, dst, stamp, size);
    assert.ok(!fsSync.existsSync(src), 'source moved (grandparent symlink not caught)');
    assert.ok(fsSync.existsSync(dst), 'destination created through symlinked ancestor');
  });

  await test('[move] happy path: forward move', async (dir) => {
    const src = path.join(dir, 'file.txt');
    const dst = path.join(dir, 'sub', 'file.txt');
    await fs.mkdir(path.join(dir, 'sub'));
    await fs.writeFile(src, 'hello');
    const { stamp, size } = getStamp(src);
    await move(src, dst, stamp, size);
    assert.ok(!fsSync.existsSync(src), 'source removed');
    assert.equal(await fs.readFile(dst, 'utf8'), 'hello');
  });

  await test('[move] happy path: roundtrip (forward then undo)', async (dir) => {
    const src = path.join(dir, 'file.txt');
    const dst = path.join(dir, 'sub', 'file.txt');
    await fs.mkdir(path.join(dir, 'sub'));
    await fs.writeFile(src, 'roundtrip');
    const { stamp, size } = getStamp(src);
    await move(src, dst, stamp, size);
    await move(dst, src, stamp, size);
    assert.ok(fsSync.existsSync(src), 'source restored');
    assert.ok(!fsSync.existsSync(dst), 'destination removed');
    assert.equal(await fs.readFile(src, 'utf8'), 'roundtrip');
  });

  // --- FILESYSTEM DEMONSTRATION (does NOT call move()) ---

  await test('[fs-demo] unlink failure after link leaves duplicate (no cleanup)', async (dir) => {
    // FILESYSTEM DEMONSTRATION — does NOT call the production move() module.
    // Shows the raw effect when fs.link succeeds and fs.unlink fails: both
    // paths exist as hard links to the same inode.
    //
    // Historical context: before the move.cjs fix, the raw EACCES from
    // unlink propagated without naming the destination, and the old caller
    // (tools.cjs) swallowed it in an empty catch{} with no undo entry.
    // After the fix, move.cjs wraps the error with both paths (MOVE_PARTIAL)
    // and the caller code has halt/surface logic for that error. However,
    // that caller path was verified only in pre-guard mocked-boundary tests
    // (test_caller.cjs, now explicitly skipped); in the current guarded
    // code, SORT_DISABLED returns before scan/undo reach move().
    //
    // Actual fault injection between link and unlink is tested in
    // test_move_fault.cjs via monkey-patching. This demo uses manual
    // fs operations with a permission change to show the filesystem effect.
    const srcDir = path.join(dir, 'src');
    const dstDir = path.join(dir, 'dst');
    await fs.mkdir(srcDir);
    await fs.mkdir(dstDir);
    const src = path.join(srcDir, 'file.txt');
    const dst = path.join(dstDir, 'file.txt');
    await fs.writeFile(src, 'important');

    await fs.link(src, dst);
    await fs.chmod(srcDir, 0o555);
    try {
      await assert.rejects(() => fs.unlink(src), /EACCES|permission/i);
      assert.ok(fsSync.existsSync(src), 'source still exists (unlink failed)');
      assert.ok(fsSync.existsSync(dst), 'destination exists (link succeeded)');
      assert.equal(fsSync.statSync(src).ino, fsSync.statSync(dst).ino, 'same inode');
    } finally {
      await fs.chmod(srcDir, 0o755);
    }
  });

  // ===================================================================
  console.log('\n--- Section 2: Caller-replica tests (tools.cjs undo/scan loop logic) ---');
  console.log('    These replicate tools.cjs lines 36-42 and 69-73 because');
  console.log('    tools.cjs requires Electron and cannot be loaded here.\n');
  // ===================================================================

  await test('[caller-replica] undo: user-modified file preserved', async (dir) => {
    const src = path.join(dir, 'file.txt');
    const dst = path.join(dir, 'sub', 'file.txt');
    await fs.mkdir(path.join(dir, 'sub'));
    await fs.writeFile(src, 'original');
    const { stamp, size } = getStamp(src);
    await move(src, dst, stamp, size);
    await fs.writeFile(dst, 'user edited this');
    await assert.rejects(() => move(dst, src, stamp, size), /File changed/);
    assert.ok(fsSync.existsSync(dst));
    assert.equal(await fs.readFile(dst, 'utf8'), 'user edited this');
  });

  await test('[caller-replica] undo: partial restore with failure counting', async (dir) => {
    // Replicates tools.cjs lines 36-42
    const files = [];
    for (const name of ['a.txt', 'b.txt']) {
      const src = path.join(dir, name);
      const sub = path.join(dir, 'Sorted');
      await fs.mkdir(sub, { recursive: true });
      const dst = path.join(sub, name);
      await fs.writeFile(src, `content of ${name}`);
      const { stamp, size } = getStamp(src);
      await move(src, dst, stamp, size);
      files.push([src, dst, stamp, size]);
    }
    await fs.writeFile(files[1][1], 'user modified');

    // Exact caller logic from tools.cjs:
    // let failed=[]
    // for(const [a,b,t,n] of undo){
    //  try{await move(b,a,t,n)}catch{failed.push([a,b,t,n])}
    // }
    // const count=undo.length-failed.length
    // undo=failed
    // return 'Restored '+count+' files. Skipped '+failed.length+'.'
    let caller_failed = [];
    for (const [a, b, t, n] of files) {
      try { await move(b, a, t, n); } catch { caller_failed.push([a, b, t, n]); }
    }
    const count = files.length - caller_failed.length;
    const undo = caller_failed;
    const result = 'Restored ' + count + ' files. Skipped ' + caller_failed.length + '.';

    assert.equal(result, 'Restored 1 files. Skipped 1.');
    assert.equal(undo.length, 1, 'failed list retained for retry');
    assert.ok(fsSync.existsSync(files[0][0]), 'a.txt restored');
    assert.ok(fsSync.existsSync(files[1][1]), 'b.txt stays at destination');
  });

  await test('[caller-replica] scan: collision not added to undo list', async (dir) => {
    // Replicates tools.cjs lines 69-73
    const items = [];
    const sub = path.join(dir, 'ByExt');
    await fs.mkdir(sub);

    const srcA = path.join(dir, 'a.txt');
    const dstA = path.join(sub, 'a.txt');
    await fs.writeFile(srcA, 'aaa');
    const infoA = getStamp(srcA);
    items.push([srcA, dstA, infoA.stamp, infoA.size]);

    const srcB = path.join(dir, 'b.txt');
    const dstB = path.join(sub, 'b.txt');
    await fs.writeFile(srcB, 'bbb');
    await fs.writeFile(dstB, 'collision');
    const infoB = getStamp(srcB);
    items.push([srcB, dstB, infoB.stamp, infoB.size]);

    // Exact caller logic:
    // undo=[]
    // for(const item of result.moves){
    //  try{await fs.mkdir(...);await move(...item);undo.push(item)}catch{}
    // }
    let undo = [];
    for (const item of items) {
      try {
        await fs.mkdir(path.dirname(item[1]), { recursive: true });
        await move(...item);
        undo.push(item);
      } catch {}
    }
    assert.equal(undo.length, 1, 'only a.txt recorded in undo');
    assert.ok(!fsSync.existsSync(srcA), 'a.txt moved');
    assert.ok(fsSync.existsSync(srcB), 'b.txt not moved (collision)');
    assert.equal(await fs.readFile(dstB, 'utf8'), 'collision', 'collision file preserved');
  });

  await test('[caller-replica] scan: catch{} swallows error silently — no undo for failed move', async (dir) => {
    // Demonstrates that the caller's empty catch{} means a move failure
    // (e.g., from the unlink bug) produces no undo entry AND no error
    // is reported to the user beyond the count mismatch.
    const items = [];
    const sub = path.join(dir, 'ByExt');
    await fs.mkdir(sub);

    // Only one file, and it will fail because we make it a directory
    const srcA = path.join(dir, 'dir_not_file');
    await fs.mkdir(srcA);
    const dstA = path.join(sub, 'dir_not_file');
    items.push([srcA, dstA, 0, 0]); // bad stamp/size — will fail "File changed" or "not a file"

    let undo = [];
    for (const item of items) {
      try {
        await fs.mkdir(path.dirname(item[1]), { recursive: true });
        await move(...item);
        undo.push(item);
      } catch {}
    }
    assert.equal(undo.length, 0, 'failed move not in undo list');
    // The user sees "Moved 0 of 1" but no error detail — the catch{} is silent
  });

  // --- Summary ---
  await teardown();
  console.log(`\n${'='.repeat(60)}`);
  console.log(`${passed + failed} tests: ${passed} passed, ${failed} failed`);
  console.log(`Platform: ${os.platform()} ${os.arch()}, Node ${process.version}`);
  console.log(`Coverage: production move.cjs + caller-replica loops`);
  console.log(`NOT covered: Electron integration, packaged app, Windows, TOCTOU races`);
  if (failures.length) {
    console.log('\nFailures:');
    for (const f of failures) {
      console.log(`  ${f.name}: ${f.error.message}`);
      if (f.error.stack) console.log(`    ${f.error.stack.split('\n').slice(1, 3).join('\n    ')}`);
    }
  }
  process.exit(failed > 0 ? 1 : 0);
})();
