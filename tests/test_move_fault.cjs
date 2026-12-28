/**
 * Fault-injection tests for desktop/move.cjs — the production module.
 *
 * These tests monkey-patch fs.unlink on the same module-level fs object
 * that move.cjs captured at require() time, injecting controlled failures
 * to exercise the unlink-after-link failure path.
 *
 * PURPOSE: Obtain a failing (red) result against the UNFIXED move.cjs,
 * then a passing (green) result after the fix.
 *
 * ACCEPTANCE CRITERION (revised from earlier "clean up the orphan"):
 * When unlink fails after a successful link, move() must:
 *   1. Throw an error whose message names BOTH affected paths so the
 *      caller (or user) can inspect them.
 *   2. Attempt NO rollback unlink of the destination — any such unlink
 *      is racy (the path may have been replaced between the check and
 *      the unlink) and risks deleting someone else's file.
 *   3. Leave both paths as the filesystem left them. After the error,
 *      both paths POTENTIALLY still exist but their contents are not
 *      guaranteed — concurrent processes can alter or replace either
 *      path at any time. The paths require manual inspection.
 *
 * The old (incorrect) criterion was: "destination must be cleaned up."
 * That is wrong because rollback-unlink is itself racy.
 *
 * SCOPE: Calls the actual require("../desktop/move.cjs") with real fs
 * operations on synthetic temp files. No Electron, no user files.
 * NOT COVERED: See test_move.cjs header for full scope limitations.
 *
 * Run: node tests/test_move_fault.cjs
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const move = require('../desktop/move.cjs');

let tmpDir;
let passed = 0;
let failed = 0;
const failures = [];

async function setup() {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'stride-fault-test-'));
}
async function teardown() {
  if (tmpDir) await fs.rm(tmpDir, { recursive: true, force: true });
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
  console.log('move.cjs fault-injection tests\n');
  await setup();

  const realUnlink = fs.unlink;

  // ------------------------------------------------------------------
  // Test 1: unlink failure after link — error must name both paths
  // ------------------------------------------------------------------
  await test('[fault] unlink failure: error must name both affected paths', async (dir) => {
    // Inject: fs.unlink fails with EACCES after fs.link has succeeded.
    //
    // Pre-fix behavior: move() lets the EACCES propagate as-is. The error
    //   names only the source path (from the OS). The caller has no way to
    //   know the destination also exists and needs inspection.
    // Post-fix behavior: move() catches the unlink error and throws a new
    //   error whose message includes BOTH the source and destination paths,
    //   so the caller can report actionable residual state.
    //
    // This test does NOT assert cleanup of the destination — that would
    // require a rollback unlink, which is racy and risks deleting a
    // replacement file inserted by a concurrent process.
    const src = path.join(dir, 'file.txt');
    const dst = path.join(dir, 'sub', 'file.txt');
    await fs.mkdir(path.join(dir, 'sub'));
    await fs.writeFile(src, 'important data');
    const { stamp, size } = getStamp(src);

    fs.unlink = async function injectedUnlink(p) {
      const err = new Error('EACCES: permission denied, unlink \'' + p + '\'');
      err.code = 'EACCES';
      throw err;
    };

    try {
      let thrown;
      try {
        await move(src, dst, stamp, size);
        assert.fail('move() must throw when unlink fails');
      } catch (e) {
        thrown = e;
      }

      // The error message must name both paths so the caller can act
      assert.ok(
        thrown.message.includes(src) && thrown.message.includes(dst),
        `Error must name both paths. Got: "${thrown.message}"`
      );

      // Both paths potentially exist — we describe them as requiring
      // inspection, not as guaranteed copies (concurrent replacement
      // can alter either path between our operations)
    } finally {
      fs.unlink = realUnlink;
    }
  });

  // ------------------------------------------------------------------
  // Test 2: no rollback unlink attempted — move must not call unlink
  //         a second time (which would be the destination rollback)
  // ------------------------------------------------------------------
  await test('[fault] no rollback unlink: move must not attempt to remove destination', async (dir) => {
    // If move() tried to roll back by unlinking the destination, that
    // second unlink is racy: between any inode check and the unlink,
    // the path can be replaced by a concurrent process.
    // Correct behavior: exactly one unlink call (the source removal that
    // failed), no second call.
    const src = path.join(dir, 'file.txt');
    const dst = path.join(dir, 'sub', 'file.txt');
    await fs.mkdir(path.join(dir, 'sub'));
    await fs.writeFile(src, 'data');
    const { stamp, size } = getStamp(src);

    let unlinkCallCount = 0;
    fs.unlink = async function countingUnlink(p) {
      unlinkCallCount++;
      const err = new Error('EACCES: permission denied');
      err.code = 'EACCES';
      throw err;
    };

    try {
      await assert.rejects(() => move(src, dst, stamp, size));
      assert.equal(unlinkCallCount, 1,
        `move() must call unlink exactly once (source removal). Called ${unlinkCallCount} times — ` +
        (unlinkCallCount > 1 ? 'a rollback unlink was attempted, which is racy' : 'unexpected'));
    } finally {
      fs.unlink = realUnlink;
    }
  });

  // ------------------------------------------------------------------
  // Test 3: shared-inode content modification (relabeled — NOT a
  //         pathname swap; writeFile on a hard link modifies the shared
  //         inode, so both paths see the same changed content)
  // ------------------------------------------------------------------
  await test('[fault] shared-inode write then unlink failure: both paths reflect modified content', async (dir) => {
    // After link(a,b), a and b are hard links to the same inode.
    // writeFile(a, ...) modifies that shared inode's content — it does
    // NOT replace the pathname with a different file. Both paths then
    // contain the modified content. This is NOT the same as a concurrent
    // process replacing the source pathname with a distinct file.
    const src = path.join(dir, 'file.txt');
    const dst = path.join(dir, 'sub', 'file.txt');
    await fs.mkdir(path.join(dir, 'sub'));
    await fs.writeFile(src, 'original data');
    const { stamp, size } = getStamp(src);

    fs.unlink = async function writeThenFail(p) {
      // Modify shared inode content (not a pathname swap)
      await fs.writeFile(src, 'modified shared inode');
      const err = new Error('EACCES: permission denied');
      err.code = 'EACCES';
      throw err;
    };

    try {
      let thrown;
      try { await move(src, dst, stamp, size); } catch (e) { thrown = e; }
      assert.ok(thrown, 'move() must throw');
      assert.ok(
        thrown.message.includes(src) && thrown.message.includes(dst),
        'error must name both paths'
      );
      // Both paths exist and share the modified content (same inode)
      assert.ok(fsSync.existsSync(src));
      assert.ok(fsSync.existsSync(dst));
      assert.equal(fsSync.statSync(src).ino, fsSync.statSync(dst).ino,
        'still the same inode (shared-inode write, not a swap)');
    } finally {
      fs.unlink = realUnlink;
    }
  });

  // ------------------------------------------------------------------
  // Test 3b: ACTUAL source-pathname-swap race characterization
  //          A concurrent process replaces the source PATH with a
  //          different inode between link and unlink. The unlink
  //          succeeds — and DELETES THE REPLACEMENT FILE.
  // ------------------------------------------------------------------
  await test('[race] source pathname swapped between link and unlink: unlink deletes replacement', async (dir) => {
    // This characterizes the TOCTOU data-loss race that move() cannot
    // prevent in userspace:
    //
    //   1. link(a, b) succeeds — b now shares a's inode (original data)
    //   2. Concurrent process: unlinks a, creates new file at path a
    //      (different inode, different content — "someone else's file")
    //   3. unlink(a) succeeds — but it deletes the REPLACEMENT, not the
    //      original. The replacement's data is lost.
    //   4. Original data survives only at b (the destination).
    //
    // move() reports success. The caller has no way to know that it
    // deleted someone else's file. This is an inherent TOCTOU race
    // between link and unlink. Lock semantics vary by platform,
    // filesystem, operation and participants; cooperative locks cannot
    // protect against non-cooperating processes. No safe design for
    // closing this race has been established or validated in this project.
    // The MOVE_PARTIAL error reporting addresses unlink *failure* diagnosis
    // only; it does not detect or prevent this silent data-loss race where
    // unlink *succeeds* on a replaced file.
    //
    // This test does NOT claim the race is fixed. It documents the
    // observed behavior and remains a DATA-LOSS RELEASE BLOCKER.
    const src = path.join(dir, 'file.txt');
    const dst = path.join(dir, 'sub', 'file.txt');
    await fs.mkdir(path.join(dir, 'sub'));
    await fs.writeFile(src, 'original data');
    const { stamp, size } = getStamp(src);
    const originalIno = fsSync.statSync(src).ino;

    fs.unlink = async function swapThenUnlink(p) {
      // Simulate concurrent replacement: remove source, create new file
      // at same path with a DIFFERENT inode
      await realUnlink(p);
      await fs.writeFile(p, 'someone elses important file');
      const replacementIno = fsSync.statSync(p).ino;
      assert.notEqual(replacementIno, originalIno,
        'replacement must be a different inode (real pathname swap)');
      // Now let the real unlink proceed — it will delete the replacement
      return realUnlink(p);
    };

    try {
      // move() succeeds — it has no way to detect the swap
      await move(src, dst, stamp, size);

      // Source path is gone — the replacement was deleted
      assert.ok(!fsSync.existsSync(src),
        'source path gone: unlink deleted the replacement file (DATA LOSS)');

      // Destination has the original data (it was linked before the swap)
      assert.ok(fsSync.existsSync(dst));
      assert.equal(await fs.readFile(dst, 'utf8'), 'original data',
        'destination has original data (linked before swap)');

      // The replacement file's content ("someone elses important file")
      // is irretrievably lost. This is the data-loss race.
      console.log('    NOTE: replacement file at source path was deleted by');
      console.log('          unlink — data loss for the concurrent process.');
      console.log('          This TOCTOU race is a release blocker.');
    } finally {
      fs.unlink = realUnlink;
    }
  });

  // ------------------------------------------------------------------
  // Test 4: destination replaced after link, before error handling
  // ------------------------------------------------------------------
  await test('[fault] destination replaced after link: must not assume dst is our link', async (dir) => {
    // Scenario: link(a,b) succeeds, unlink(a) fails. Between those calls,
    // another process replaces b with entirely different content.
    // The error must still name both paths. No attempt to unlink b
    // (which would delete someone else's file).
    const src = path.join(dir, 'file.txt');
    const dst = path.join(dir, 'sub', 'file.txt');
    await fs.mkdir(path.join(dir, 'sub'));
    await fs.writeFile(src, 'my data');
    const { stamp, size } = getStamp(src);

    fs.unlink = async function replaceDstThenFail(p) {
      // Simulate: another process replaces dst between link and error handling
      await realUnlink(dst);
      await fs.writeFile(dst, 'someone elses file');
      const err = new Error('EACCES: permission denied');
      err.code = 'EACCES';
      throw err;
    };

    try {
      let thrown;
      try {
        await move(src, dst, stamp, size);
      } catch (e) {
        thrown = e;
      }
      assert.ok(thrown, 'move() must throw');
      // dst now contains someone else's data — it must not be deleted
      assert.ok(fsSync.existsSync(dst), 'destination path exists');
      assert.equal(
        await fs.readFile(dst, 'utf8'), 'someone elses file',
        'replacement content at destination must be intact'
      );
      assert.ok(fsSync.existsSync(src), 'source path exists');
    } finally {
      fs.unlink = realUnlink;
    }
  });

  await teardown();
  console.log(`\n${'='.repeat(60)}`);
  console.log(`${passed + failed} tests: ${passed} passed, ${failed} failed`);
  console.log(`Platform: ${os.platform()} ${os.arch()}, Node ${process.version}`);
  if (failures.length) {
    console.log('\nFailing tests (expected pre-fix):');
    for (const f of failures) console.log(`  ${f.name}: ${f.error.message}`);
  }
  process.exit(failed > 0 ? 1 : 0);
})();
