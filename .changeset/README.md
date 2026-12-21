# Changesets

Every pull request that changes `packages/tueely` needs a changeset: a short markdown file in this folder that says which version bump it needs and what to write in the changelog.

```bash
pnpm changeset
```

Pick **patch** for a fix, **minor** for a new feature or (while we are on 0.x) a breaking change. Never pick **major** on 0.x: it jumps the package to 1.0.0.

All modules share one version, so start the summary with the module, and write it for the people who run Tueely sites: "ordering: fix tax rounding on orders with modifiers", not "fix bug". Mention anything they have to do when upgrading.

See [docs/RELEASING.md](../docs/RELEASING.md) for the whole release process.
