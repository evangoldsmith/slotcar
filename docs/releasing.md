# Releasing

Merging to `main` is releasing. `.github/workflows/deploy.yml` then:

1. runs every check, the browser tests included. If one fails, nothing is published;
2. builds the game with its version number, which shows in Settings;
3. publishes it to GitHub Pages;
4. makes a GitHub release with that number and a list of the pull requests in it.

## Version numbers

`version` in `package.json` is where a series starts. Each merge adds one to the last number by
itself: 0.9.0, 0.9.1, 0.9.2 and so on. To start a new series, change `version` in a pull request
(`npm version 1.0.0 --no-git-tag-version`). The public launch is 1.0.0.

## Undoing a bad release

- **Right way:** press Revert on the pull request and merge the revert. It goes out as a new version.
- **Fastest:** in the Actions tab, open the last good "Deploy and release" run and choose Re-run all
  jobs. That puts the old version back until the next merge.

Saves only move forward: a save from a newer version may not open in an older one. If a release
changed `SAVE_VERSION`, fix it with a new release and don't go back.

## Before the repo goes private

- On GitHub's free plan, Pages stops when the repo goes private. Publish somewhere else first.
- "Report a problem" opens this repo's issues, which players could then not see. Change
  `REPORTS_URL` in `src/ui/reportProblem.ts`.

## When the address changes

- Progress is saved per address, so players start again at a new one. Move before the launch.
- Update the addresses in `index.html` (`og:url`, `og:image`, `twitter:image`).
- Keep `STORAGE_PREFIX` (`flatout.`) even if the game's name changes, or every save is lost.
