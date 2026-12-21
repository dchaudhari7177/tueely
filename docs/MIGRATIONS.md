# Migrations and upgrades

A migration is a numbered SQL file that changes a site's database, such as adding a table or a column. This page covers how migrations reach a client, how to upgrade one, and what to do when a module's data has to change.

## How a migration reaches a client

1. **The module ships it.** Each module has its own numbered files: `migrations/catalog/0001_init.sql`, `0002_...`.
2. **`tueely migrations` copies it.** Run in a client folder, it copies whatever that client doesn't have yet, for `core` and the modules it has enabled. Copies are numbered in the client's own order: `0002_catalog__0001_init.sql`.
3. **Wrangler applies it.** `pnpm db:migrate` (local) and `pnpm db:migrate:remote` (live) run each file once and record its name in the database.

The whole package has one version, but each module has its own migrations. A release that changes only `ordering` gives no new SQL to a client that doesn't use `ordering`.

## Upgrading a client

From the client's folder:

1. Read the changelog for every version between the old one and the new one.
2. Set the new version in `package.json` and run `pnpm install`.
3. `pnpm migrations`, then review and commit the new files.
4. `pnpm db:migrate`, then `pnpm dev` and check the site.
5. `pnpm db:migrate:remote`. Before a risky migration, run `pnpm wrangler d1 time-travel info DB` first and note the bookmark it prints.
6. `pnpm run deploy`.

**Always migrate before deploying.** New code may need the new columns. For the moments in between, the old code runs on the new database, so a migration must never break the release before it.

Nothing enforces this order yet: `pnpm run deploy` doesn't check the database. From the fleet's root, `pnpm migrations:check` lists clients with files not copied yet, but it can't tell whether copied files have been applied.

## Changing a module's data

| Change | How | Bump on 0.x |
| --- | --- | --- |
| Add a table | New migration | patch or minor |
| Add a column | New migration. Allow empty values or give a default, or it fails on a table with rows. | patch or minor |
| Fill in or correct existing rows | New migration with an `UPDATE` | patch or minor |
| Add a setting | No migration: a missing setting uses its default | patch or minor |
| Change a setting's default | No migration, but it changes existing sites: see [Changing a module clients already run](ARCHITECTURE.md#changing-a-module-clients-already-run) | minor |
| Rename a setting | New migration that copies the value in `core_settings` to the new key. Remove the old key in a later release. | minor |
| Rename a column, or change its type | Add a new column and move over in three releases (below) | minor |
| Remove a table or column | Stop using it first, drop it in a later release (below) | minor |

Migrations only change structure and existing rows. Dishes, prices and other content come from the admin or a seed file.

### Renaming or removing something takes several releases

If the old code still needs a column, dropping it breaks the live site between migrating and deploying. It also makes it impossible to go back a version. So spread the change out. To replace column `a` with `b`:

| Release | Migration | Code |
| --- | --- | --- |
| 0.5 | Add `b` and copy `a` into it | Writes both. Reads `b`, or `a` where `b` is empty. |
| 0.6 | Copy any rows still missing `b` | Uses only `b` |
| 0.7 or later | Drop `a` | No change |

- **Release the drop only when every client is on a version that no longer uses `a`.** Here that's 0.6. Say so in the changelog too, because sites outside our fleet may skip versions.
- **Upgrade to 0.5 at a quiet time.** If someone edits `a` after the migration runs but before the new code is live, `b` keeps the old value.
- **Often the best choice is not to rename.** Columns aren't shown to owners, so an imperfect name costs little.

## What happens when...

| Case | What happens | What to do |
| --- | --- | --- |
| **A client skips versions** (0.4 to 0.7) | Every migration in between is copied, in order | Nothing extra, unless the changelog names a version to stop at. Then upgrade and deploy that one first. |
| **A module is switched on later** | All its migrations are copied, numbered after the client's existing ones | `pnpm migrations`, then migrate and deploy as usual |
| **A module is switched off** | Its pages go. Its tables and data stay. | Nothing. Switching it back on picks up where it left off. |
| **A client goes back a version** | The code goes back and the database doesn't | Set the old version and deploy. This works as long as nothing it needs was dropped. |
| **The data itself must go back** | Wrangler can restore the live database to an earlier moment: up to 7 days back on Cloudflare's free plan, 30 on the paid one | `pnpm wrangler d1 time-travel restore DB --bookmark=<bookmark>`, with the bookmark from step 5 above. **Everything saved since then is lost, orders included.** |
| **A migration fails** | That file is undone completely, later files don't run, and earlier ones stay applied | Don't deploy. If that client's data is the cause, fix the data and run it again. |
| **A shipped migration fails for everyone** | No database has applied it | The one time a shipped file may be corrected. Deprecate the bad version and fix the file in the next release. In each client that copied it, delete that copy and any later ones that haven't been applied, then run `pnpm migrations`. |
| **A shipped migration was edited, renamed or deleted, or a new one was numbered before it** | `tueely migrations` refuses and copies nothing | Put the file back and add the change as the next number |
| **A fix is needed on an older version** (0.4.1 after 0.5 is out) | Its next migration number is already used by 0.5 | Keep migrations out of fixes to older versions |
| **A module becomes its own package** | Nothing runs again, as long as its name and files stay the same | Keep both |
| **A module is renamed** | It counts as a new module: empty tables, with the old data left behind | Don't. Change its wording in a preset instead. |
| **A module is split in two** | The new module starts with empty tables | List the old module in `requires` so the new one's migrations run after it, and copy the rows in the new module's first migration |
| **A client needs one-off SQL**, such as moving an existing live site in | `tueely migrations` numbers its own files after it | Add it to the client's `migrations/` with the next number and no double underscore in the name: `0007_adopt_old_tables.sql` |

## Traps in D1

- **Don't rebuild a table that other tables point to.** SQLite guides often suggest creating a new table, copying the rows, then dropping the old one. With `catalog_categories`, the drop clears the category on every dish, and the migration still reports success. `PRAGMA defer_foreign_keys` doesn't prevent it. Add a new column instead.
- **A new `NOT NULL` column needs a default.** Without one, the migration fails.
- **Drop a column's index before the column.** Otherwise the migration fails. `catalog_items.barcode` has one, for example.

## What is checked, and what isn't

| Rule | Checked by |
| --- | --- |
| Migrations are numbered without gaps, and a module creates only its own tables | `pnpm check` |
| Shipped migrations aren't edited, renamed, deleted or inserted before | `tueely migrations`, in a client that already has them |
| A shipped file isn't edited in a package pull request | **Review only** |
| The old code still works after the migration | **Review only** |
| The database is migrated before a deploy | **Whoever deploys** |

Planned: package CI that compares migrations with the last release, and upgrade pull requests that rehearse migrations on a copy of the client's database.
