## Don't do

- **Don't evaluate `options.now ?? new Date()` more than once in the same function.** Assign to a variable first (`const now = options.now ?? new Date()`). Two calls straddle millisecond boundaries and produce inconsistent timestamps.

- **Don't write files inside a symlink's `trashedPath` without checking `isDirectory()` first.** `join(trashedPath, "file.json")` breaks when `trashedPath` is a file or symlink. Always `lstat` and guard with `isDirectory()` before writing into a path.

- **Don't store `rawTargetPath` (relative symlink value) as the public `targetPath` when the plan spec expects a resolved absolute path.** If the spec uses absolute targets in tests but the implementation uses `readlink` raw output, the two diverge silently for relative symlinks. Decide consistently: either always resolve to absolute with `resolve(dirname, raw)`, or always store raw — and make the test match.

- **Don't call `scanManagedItems` twice per compound CLI command** (e.g. `inspect`, `trash`). Scan once, find the item, pass it forward. Repeated scans are redundant I/O and will feel slow on large skill trees.
