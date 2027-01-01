// Works out a release's version number. package.json holds the first version of
// a series (say 1.2.0); each release after it in the same series adds one to
// the last number (1.2.1, 1.2.2, ...), counted from the tags already there.

const VERSION_TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

/** `base` is package.json's version, `tags` every tag in the repo. Returns it without the "v". */
export function nextVersion(base: string, tags: readonly string[]): string {
  const first = VERSION_TAG.exec('v' + base);
  if (!first) throw new Error(`package.json's version should look like 1.2.3, not "${base}"`);
  const [major, minor, patch] = first.slice(1).map(Number);
  const released = tags
    .map((tag) => VERSION_TAG.exec(tag)?.slice(1).map(Number))
    .filter((numbers) => numbers !== undefined)
    .filter((numbers) => numbers[0] === major && numbers[1] === minor)
    .map((numbers) => numbers[2]);
  return `${major}.${minor}.${Math.max(patch, ...released.map((last) => last + 1))}`;
}

/** The version a commit was already released as, if any of its tags is a version. */
export function releasedAs(tagsHere: readonly string[]): string | undefined {
  return tagsHere.find((tag) => VERSION_TAG.test(tag))?.slice(1);
}
