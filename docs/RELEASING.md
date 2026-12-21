# Releasing to npm

How a change gets from a pull request into the `tueely` package on npm, and what to know before cutting a version.

## The short version

1. Every PR that changes `packages/` includes a changeset (`pnpm changeset`).
2. When it merges, CI opens or updates a pull request called **Release**. It shows the next version and the changelog.
3. Merging **Release** makes CI **stage** the new version on npm. A staged version exists on npm but nobody can install it.
4. A maintainer runs `pnpm release:approve` on their own machine and enters their npm 2FA code, and the version goes public.

Nothing reaches npm without a person approving it with 2FA. A leaked CI token or a compromised dependency can stage a version, but can't make it installable.

---

## 1. Words

| Word | Meaning here |
| --- | --- |
| **package** | One installable thing. Tueely is one package, `tueely` (unscoped), at `packages/tueely`. Its parts are entry points inside it (`tueely/server`, `tueely/catalog`), not separate packages. |
| **npm organization** | `tueely` on npmjs.com (owners `tueely-admin`, `ayshushus`). It owns the `tueely` package and reserves the `@tueely/` scope for anything that has to be separate later, such as an integration with a heavy dependency (`@tueely/stripe`). |
| **version** | `0.4.2`. Once published, a version can never change or be reused, even after it's deleted. |
| **dist-tag** | A label pointing at a version. `latest` is what `pnpm add tueely` installs. `next` holds test builds. |
| **changeset** | A small markdown file in `.changeset/` saying how much a PR changes the package (patch, minor, major), plus its changelog line. |
| **staged version** | Uploaded to npm, waiting for approval. Not installable. Approve or reject it with 2FA. |
| **trusted publishing** | npm accepts uploads from one named GitHub workflow (`release.yml`, environment `npm`, repo `tueely/tueely`) with no stored npm token. |
| **provenance** | A signed record, shown on npmjs.com, that a version was built by this repo's CI from a specific commit. Added automatically under trusted publishing. |

## 2. Version numbers

One package means one version number: a site is "on 0.4.2", and the catalog, server and UI in it were built and tested together.

### We're on 0.x until a real client runs on it

In semver, `0.x` means "the API isn't settled". We stay there until a live client has run on the package cleanly for a few weeks, then release `1.0.0` deliberately.

| Your change | Choose (on 0.x) | Example | Choose (from 1.0) |
| --- | --- | --- | --- |
| Bug fix | **patch** | 0.4.1 → 0.4.2 | patch |
| New feature, setting, module, entry point, or a migration that only adds | **patch** or **minor** | 0.4.2 → 0.5.0 | minor |
| Breaking: removed or renamed option, setting, wording key, route id, export or table; a changed default; a migration that drops something | **minor** | 0.4.2 → 0.5.0 | major |

The version covers every module, so the biggest change decides it: a catalog fix and a new ordering feature go out together as a minor. A change to existing behaviour also [ships switched off](ARCHITECTURE.md#changing-a-module-clients-already-run).

**Never choose `major` on 0.x.** Changesets turns a major on 0.x into `1.0.0`.

Client sites pin an exact version (`"tueely": "0.4.2"`, no `^`), so nothing changes under a client until someone bumps it.

### What counts as breaking

Anything a client folder can touch:
- config options (`catalog({ stock: true })`)
- setting, wording, permission and route-id keys
- entry points (`tueely/catalog/server`), exported functions, types and components
- theme token names
- CLI commands and flags
- table and column names

Anything not exported can change freely: `exports` in `package.json` is the public surface.

## 3. Day to day: making a change

```bash
git switch -c fix-tax-rounding
# ...edit packages/tueely...
pnpm check                 # boundaries, build, typecheck, tests, publint, arethetypeswrong
pnpm changeset             # pick the bump and write one line
git add . && git commit
```

Write the changeset line for the people running Tueely sites, and start it with the module: "ordering: fix tax rounding on orders with modifiers", not "fix bug". If upgrading takes any work, such as a new setting to turn on, a migration or a version to stop at first, say so there. CI fails a PR that changes `packages/` without a changeset. Docs-only and tooling-only PRs don't need one (`pnpm changeset --empty` if CI insists).

Several changesets can pile up between releases. The Release PR combines them: one patch plus one minor gives a minor.

## 4. Cutting a release

1. **Look at the Release PR.** It's always open while changesets are waiting. Check the version number and the changelog. If the version is wrong (a breaking change marked patch), fix that changeset file in a normal PR.
2. **Merge it.** The Release workflow runs again, finds no changesets, and runs `pnpm release`. That builds and runs `changeset publish`, which **stages** the new version (`.changeset/config.json` sets `"stagedPublishing": true`). It also pushes a git tag and creates a GitHub release.
3. **Approve it** from your machine:

   ```bash
   npm login                     # once; your account needs 2FA
   pnpm release:approve --list   # see what's staged
   npm stage download <id>       # optional: inspect the tarball first
   pnpm release:approve          # approve it; npm asks for your 2FA code
   ```

4. **Check it:** `npm view tueely version`, and the package page on npmjs.com, which should show the provenance badge.

To throw a staged version away instead, run `npm stage reject <id>`. Its GitHub release will already exist, so delete that by hand. The next release takes the next version number.

## 5. Test versions before releasing

From quickest to most realistic:

1. **Link the fleet to your checkout.** The fleet's `pnpm-workspace.yaml` has `overrides: tueely: link:../tueely/packages/tueely`. Every client uses your local package, and edits show up after `pnpm build` here. This is the default while nothing is published.
2. **Check what npm would get.** `pnpm release:plan` shows the version that would go out. `cd packages/tueely && pnpm pack` builds the exact tarball (`tar -tzf` it). Install that tarball in a copy of a client to test it exactly as published: `pnpm add ./tueely-0.1.0.tgz`. `pnpm check` runs publint and arethetypeswrong on it.
3. **Snapshot to `next`.** In GitHub: Actions → Release → Run workflow. It stages something like `0.5.0-next-20261216120000` under the `next` tag. Approve it, then `pnpm add tueely@next` in a canary client. `latest` never moves.
4. **A pre-release series**, for a long test such as `1.0.0`:

   ```bash
   pnpm changeset pre enter rc   # versions become 1.0.0-rc.0, rc.1, ... on the "rc" tag
   # merge PRs and Release PRs as usual
   pnpm changeset pre exit       # the next Release PR is plain 1.0.0 on "latest"
   ```

   `pre enter` and `pre exit` change files in `.changeset/`, so commit them in a PR.

## 6. Adding a module

```bash
pnpm new-module gift-cards --title "Gift cards"
# write it, test it, add a "minor" changeset
```

This creates `src/modules/gift-cards/`, `migrations/gift-cards/0001_init.sql`, and a `tueely/gift-cards` entry point in `package.json`. It's part of the same package and version, so npm needs no new name and no extra setup.

Before starting one, check it against [Where module lines go](ARCHITECTURE.md#where-module-lines-go).

A new separate package (`@tueely/<name>`) is only worth it for code that runs somewhere other than a site's Worker and browser, or pulls in a large dependency most sites don't want. [ARCHITECTURE.md](ARCHITECTURE.md#when-a-part-becomes-its-own-package) has the full rule. If one is ever added, its name has to be published once by hand (a 0.0.0 placeholder) and given its own trusted publisher before CI can stage it, because npm only trusts packages that already exist.

## 7. When something goes wrong

| Problem | What to do |
| --- | --- |
| A bad version is public | Don't unpublish. Release a fix as the next patch. Mark the bad one: `npm deprecate "tueely@0.5.1" "Tax rounding bug: use 0.5.2"`. |
| Need `latest` back on the old version now | `npm dist-tag add tueely@0.5.0 latest` |
| Unpublishing | Only allowed within 72 hours, and the version number is gone forever. Treat it as unavailable. |
| Release failed halfway | Re-run the workflow. A version already staged or published is skipped. |
| Approval failed | Run `pnpm release:approve` again. It only shows what's still staged. |
| Lost access to npm | The org has two owners. Keep 2FA recovery codes somewhere safe. |

## 8. Things that will bite you

- **Don't rename `release.yml`** or publish from another workflow. npm trusts exactly that file, in the `npm` environment, in `tueely/tueely`, and allows one trusted publisher per package. That's why snapshots run as a second job inside `release.yml`.
- **Forks never release.** Both release jobs check `github.repository == 'tueely/tueely'`, so a push to a personal copy such as `ayshushus/tueely` does nothing. Work happens on a fork or branch, and a PR into `tueely/tueely` brings it in.
- **CI doesn't run on the Release PR.** GitHub doesn't start workflows for PRs opened with the built-in token. If branch protection requires CI to pass, the Release PR can never merge. Either don't require checks on `changeset-release/*` branches, or give `changesets/action` a GitHub App token via `github-token`. The Release workflow runs `pnpm check` on `main` itself, so the code was already checked.
- **Don't run `changeset version` on your laptop.** CI does it. Locally it fails without a `GITHUB_TOKEN`, because the changelog links PRs on GitHub.
- **A staged version holds its number.** While `0.5.1` is staged, nothing else can use `0.5.1`. After rejecting a version, don't plan on reusing its number: let the next release take the next one.
- **Migrations are forever.** Once a version with `migrations/<module>/0003_x.sql` is out, that file is copied into client folders and applied to real databases. Never edit, rename or renumber it: add `0004`. [MIGRATIONS.md](MIGRATIONS.md) has every case, including changes that need several releases.
- **Route files are referenced by path.** A module's `routes[].file` points into `dist/`. Moving a page file is fine if the module's definition moves with it. `tueelyRoutes` errors at build time if a file is missing.

## 9. One-time setup

Already done: the `tueely` npm org exists (owners `tueely-admin`, `ayshushus`), and the `tueely` package name is claimed with a 0.0.0 placeholder, so trusted publishing can be set up on it.

Still to do, in this order:

**On your machine**
- [ ] Install pnpm 12: `npm install -g pnpm@12`. Node 25 and newer no longer bundle Corepack.
- [ ] Turn on 2FA on every npm account that can publish, and keep the recovery codes.

**On GitHub, `tueely/tueely`**
- [ ] Make the repo **public**. Provenance only works from a public repo.
- [ ] Settings → Actions → General → Workflow permissions: tick **Allow GitHub Actions to create and approve pull requests**. Without it, the Release PR can't be opened. If the org setting overrides the repo's, change it at org level.
- [ ] Settings → Environments → New environment **`npm`** → Deployment branches: **main** only. Add no required reviewers: the npm 2FA approval is the human check.
- [ ] Settings → Branches → protect `main`: require PRs and the CI check, with the Release PR caveat from section 8.
- [ ] Settings → Code security: turn on secret scanning with push protection, Dependabot alerts, and private vulnerability reporting (SECURITY.md points to it).

**On npm** (needs npm 11.15 or newer, and your 2FA)
- [ ] Set the trusted publisher, allowed to stage only:

  ```bash
  npm trust github tueely --file release.yml --repo tueely/tueely --env npm --allow-stage-publish
  ```

- [ ] On the package's npmjs.com Settings page, set publishing access to **Require two-factor authentication and disallow tokens**. Staging and trusted publishing still work; only token-based direct publishing is blocked.

**First release**
- [ ] Merge the setup PR. It carries a changeset (`.changeset/first-pre-release.md`) for `0.1.0`, so the Release PR appears.
- [ ] Merge the Release PR, then run `pnpm release:approve`.
- [ ] In the fleet, set each client's `"tueely"` to `0.1.0` and remove the link override to check a real install.

## 10. Where things live

| File | Role |
| --- | --- |
| `.changeset/config.json` | Public access, staged publishing, snapshot format, GitHub changelog |
| `.github/workflows/ci.yml` | Pull requests: `pnpm check` and the changeset requirement |
| `.github/workflows/release.yml` | Release PR, staged releases, and snapshot staging. The only workflow npm trusts. |
| `scripts/approve-staged.mjs` | List and approve staged versions with 2FA |
| `scripts/new-module/` | Create a new module inside the package from the files in its `template/` folder |
| `scripts/check-boundaries.mjs` | Which folders may import which, so the one package stays layered |
| `packages/tueely/package.json` | `exports` decides what can be imported; `files` decides what's in the tarball |
