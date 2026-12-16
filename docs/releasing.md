# Releasing

For maintainers. Both packages, `@combspec/core` and `combspec`, always have the same version.

## Every release

1. On a branch, set the version in `packages/core/package.json`, in `packages/cli/package.json`, and in the cli's dependency on `@combspec/core`. Run `npm install` to update the lock file.
2. In `CHANGELOG.md`, turn **Unreleased** into `## [x.y.z] - YYYY-MM-DD` and list the changes.
3. Merge the pull request.
4. Tag the merge commit and push the tag:
   ```sh
   git checkout main && git pull
   git tag v0.1.0
   git push origin v0.1.0
   ```
5. The **Release** workflow (`.github/workflows/release.yml`) checks that the tag, both versions and the changelog agree. Then it builds and tests, publishes both packages to npm with trusted publishing, and creates the GitHub release with that version's `endpoint-template.md` attached and the changelog section as its notes.

## The first release only

npm trusted publishing can only be set up for a package that already exists, so the first version of each package is published by hand.

1. Do steps 1 to 3 above, but **don't push the tag yet**.
2. On your machine, signed in to npm with two-factor authentication on:
   ```sh
   git checkout main && git pull
   npm ci && npm run build
   npm login
   npm publish --workspace packages/core --access public
   npm publish --workspace packages/cli --access public
   ```
3. On npmjs.com, for **each** package (Settings → Trusted publisher → GitHub Actions):
   - Organization or user: `beez365-labs`
   - Repository: `combspec`
   - Workflow filename: `release.yml`
   - Environment: `npm`
4. Then, also for each package, under Settings → Publishing access, choose **Require two-factor authentication and disallow tokens**, so only the workflow and you can publish.
5. In the GitHub repository, create the environment `npm` (Settings → Environments). Add yourself as a required reviewer if every release should wait for your approval.
6. Push the tag (step 4 above). The workflow sees both packages are already on npm, skips publishing, and creates the GitHub release. From the next version on, it publishes too.
