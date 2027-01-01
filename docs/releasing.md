# Releasing @dev-mainsequence/markets-connectors

## Make a release

1. Base changes on `development`. Keep a plain `X.Y.Z` version in `package.json`
   and both root entries of `package-lock.json`. For a minor or major release,
   use `npm version minor --no-git-tag-version --ignore-scripts` or substitute
   `major`, then commit both files. Run the [local checks](../README.md#local-verification).
2. Push to `development`. The development workflow uses its GitHub run number
   to publish `X.Y.Z-dev.N` with the npm `dev` tag. Only the build copy changes.
   Check the preview with `npm view @dev-mainsequence/markets-connectors@dev version`.
3. Open an up-to-date pull request from this repository's `development` into
   `main`. Check the preview and wait for `contracts-and-accounts`. Merge using
   a merge commit and keep the development branch.
4. The push to `main` publishes `X.Y.Z` with the npm `latest` tag. Once the public
   registry confirms both the tag and the tested tarball's SHA-512 integrity,
   Actions creates the `vX.Y.Z` GitHub release at the merge commit. It merges
   that commit back into `development` and increments the patch in both files
   if the version still matches the release. A higher version stays intact.
   The bot pushes with `GITHUB_TOKEN` so this bump does not publish a preview.

Verify with `npm view @dev-mainsequence/markets-connectors dist-tags --json`,
`gh release view vX.Y.Z` and `git show origin/development:package.json` after
fetching. Consumer sites keep their locked versions until updated separately.

## Publishing access

Configure two [npm trusted publishers](https://docs.npmjs.com/trusted-publishers/)
for GitHub Actions in the package settings. Use owner `MainSequence-Markets`
and repository `ms-markets-connectors-ts`. Allow direct `npm publish`. Each
GitHub environment permits deployments only from the indicated branch.

| Branch | GitHub environment | Workflow filename | npm tag |
| --- | --- | --- | --- |
| `development` | `npm-development` | `publish-dev-to-npm.yml` | `dev` |
| `main` | `npm` | `publish-to-npm.yml` | `latest` |

Only the publish job receives `id-token: write`. It uses GitHub-hosted runners,
Node 24 and npm trusted publishing with provenance. Keep npm tokens out of
repository secrets. Every release runs the same checks as a pull request.
The read-only build job uploads the exact tarball installed in the consumer
test after all checks pass. Only the tag and version jobs can write to Git.

Keep `main` protected for admins too. Require a pull request and the current
`contracts-and-accounts` GitHub Actions check, block force pushes and deletion,
and protect `v*` tags against changes and deletion. Keep merge commits enabled
and automatic branch deletion disabled.

## Recovery

- Inspect the failed job first. For transient failures use **Re-run failed jobs**
  on the original run. The same run number identifies the preview, and an
  identical published tarball can be verified without a second upload. If the
  registry is still indexing the upload, wait for the public entry before retrying.
- On an authorization error, check the exact owner, repository, environment,
  workflow filename and publish permission in npm. The workflow never falls
  back to a stored token.
- A conflicting release tag, different package bytes at the same version or
  a newer npm tag stops the release. Investigate before choosing a new version.
  Never rewrite a release tag or replace a published package.
- If the branch advanced during the merge back, fetch and inspect both tips.
  Re-run the version job after resolving conflicts on `development`. The bot
  pushes without force. A manual preview can also be started on `development`
  from the Actions page.
