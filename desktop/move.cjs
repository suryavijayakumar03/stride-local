'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');

async function move(a, b, stamp, size) {
  const info = await fs.lstat(a, { bigint: true });
  if (!info.isFile() || Number(info.mtimeNs) !== stamp || Number(info.size) !== size) throw Error('File changed');
  for (const file of [a, b]) {
    const parent = path.dirname(file);
    if ((await fs.lstat(parent)).isSymbolicLink()) throw Error('Linked folder');
  }
  await fs.link(a, b);
  try {
    await fs.unlink(a);
  } catch (unlinkErr) {
    // link succeeded but unlink failed: both paths now potentially reference
    // the data, but concurrent processes may have altered either path between
    // our operations. Do NOT attempt to unlink(b) as rollback — that unlink
    // is racy (the path may have been replaced) and risks deleting another
    // process's file. Instead, throw an error naming both paths so the caller
    // can surface them for manual inspection.
    const err = Error(
      'Move interrupted: link created at ' + b +
      ' but could not remove source ' + a +
      '. Both paths may require inspection. Cause: ' + unlinkErr.message
    );
    err.code = 'MOVE_PARTIAL';
    err.source = a;
    err.destination = b;
    err.cause = unlinkErr;
    throw err;
  }
}

module.exports = move;
