# Test report: create-missing-ledger

## Review inputs

- `code-review.md`: PASS. Sections `Code` and `Security` have no blocking findings.
- `fix-review.md`: `FIX: NONE`. No finding was fixed, so there is no fix regression test to add.
  There is no open finding for this step to repair. No production code was changed.
- The earlier adversarial review named the hard-link portability path. The final design adds a
  fallback, and the new tests exercise it. There are no findings in the final review to map.

## Coverage map before new tests

There are 137 top-level `test(...)` declarations in the six test files. `test/rules.test.ts`
also runs 43 generated scenarios through its `scenario(...)` helper, for 180 runtime tests
before this step. The final suite ran 191 tests: 180 existing tests plus the 11 added here.

| Spec scenario or code path | Existing test(s) | State before this step |
|---|---|---|
| CMD-010.01 Project without a ledger | `test/commands.test.ts`: `CMD-010.01 project without a ledger`; `test/cli.test.ts`: same name | Covered at library and CLI layers. The CLI test checks the exact ledger bytes. |
| CMD-010.02 Check after init | `test/cli.test.ts`: `CMD-010.02 check after init` | Covered. |
| CMD-010.03 Project without an openspec directory | `test/cli.test.ts`: `CMD-010.03 project without an openspec directory` | Covered for creation and exit status. Temporary-file cleanup was added to the assertion. |
| CMD-010.04 Existing ledger | `test/commands.test.ts` and `test/cli.test.ts`: `CMD-010.04 existing ledger` | Covered, including unchanged bytes and no `ledger` result. The fallback existence check was uncovered. |
| CMD-010.05 Existing ledger with a failure | `test/commands.test.ts` and `test/cli.test.ts`: `CMD-010.05 existing ledger with a failure` | Invalid YAML was covered. A parseable ledger with a `[ledger]` failure was not. |
| CMD-001 command other than check/init fails without ledger | `test/commands.test.ts`, `test/cli.test.ts`: `CMD-001.01 command without a ledger` through `show`; `test/rules.test.ts`: `LDG-001.01 missing ledger` | `show` and the rule engine were covered. The explicit `check` and `prefix add` regressions were not. |
| CMD-001 whole ledger or nothing | `test/cli.test.ts`: atomic `prefix add`, write failure keeps old ledger; CMD-010.01 to CMD-010.05 | Existing edit commands were covered. A create-mode temporary-write failure after `mkdirSync` was not. |
| CMD-002 init takes no arguments/options | `test/cli.test.ts`: `spec-ids init extra gives status 2` | A positional argument was covered. An option was not. |
| Library export `init` | `test/package.test.ts`: `PKG-003.01 main entry exports every promised operation` | Covered. |
| CLI lazy command entry | `test/cli.test.ts`: all `init` integration tests | Covered through the spawned CLI. |
| Help text | `test/cli.test.ts`: `help` | Generic usage only. Task 2.2 records the direct `node src/cli/main.ts --help` check for the new line. |
| Exclusive create via hard link | CMD-010.01 to CMD-010.03; `init refuses a dangling symlink at the ledger path` | Success and `EEXIST` refusal were covered. Temporary-file cleanup was added to the assertions. |
| No-hard-link fallback (`EPERM`, `ENOSYS`, `ENOTSUP`, `EOPNOTSUPP`) | None | Gap: success fallback, fallback existence check, and temporary cleanup. |
| Other `linkSync` failure | None | Gap: loud status 1, no ledger, temporary cleanup. |
| Existing ledger is not replaced | CMD-010.04, CMD-010.05, dangling symlink | Covered. The fallback's post-read existence check was not. |
| README instructions and library list | None | Documentation; task 3.1 records the `grep` and numbering checks. No runtime test applies. |

## Stubs written before test bodies

Each stub had a named test and a governing scenario or design item.

1. `test/commands.test.ts` — `CMD-010.05 existing ledger with a ledger failure`.
   Fixture is valid YAML but has no `next`; `parseLedger` reports a `[ledger]` failure. `init`
   must still refuse without parsing or returning a `ledger`. Covers CMD-010.05 and design
   decision 2.
2. `test/cli.test.ts` — `spec-ids init --bogus gives status 2`. Covers design decision 4 and
   the argument-parse row of the error table; no `openspec` directory or ledger is created.
3. `test/cli.test.ts` — `check without a ledger stays a failure`. Covers proposal item 3 and
   CMD-001's explicit `check` exception; the ledger remains absent.
4. `test/cli.test.ts` — `prefix add without a ledger stays a failure`. Covers proposal item 3
   and CMD-001; the ledger remains absent.
5. `test/cli.test.ts` — `an init temporary write failure creates no ledger`. A read-only
   `openspec` directory lets `mkdirSync` succeed and `writeFileSync` fail. Covers the write
   failure row of the error table and CMD-001's whole-ledger-or-nothing rule. Skips as root,
   like the existing permission tests.
6. `test/cli.test.ts` — four tests, one for each of `EPERM`, `ENOSYS`, `ENOTSUP` and
   `EOPNOTSUPP`: `init falls back when hard links fail with <code>`. A child-process preload
   replaces only `fs.linkSync` with the documented error. Covers design decision 3's fallback
   success path, exact ledger bytes, status 0, and temporary cleanup.
7. `test/cli.test.ts` — `init fallback refuses a ledger created after the read`. The simulated
   `ENOSYS` link call creates a target before throwing, so the fallback's `existsSync` sees it.
   Covers CMD-010.04 for the fallback path, unchanged bytes, status 1, and temporary cleanup.
8. `test/cli.test.ts` — `init reports a hard-link failure and removes the temporary`. Simulates
   `EIO`, which is not in the fallback list. Covers the error table's other-`linkSync`-error row,
   loud status 1, no ledger, and temporary cleanup.

No stub was added for the documented last-instant race between the fallback's `existsSync` and
`renameSync`: the design explicitly accepts that window on file systems without hard links, and
the test suite cannot turn the two calls into an atomic operation. No production behavior was
changed.

## Tests added

### `test/commands.test.ts` — 1 test

- `CMD-010.05 existing ledger with a ledger failure`: verifies that a parseable ledger with a
  `[ledger]` failure is a refusal, not an input to parse and not a reason to return new ledger
  text. Covers CMD-010.05 and design decision 2.

### `test/cli.test.ts` — 10 tests

- `spec-ids init --bogus gives status 2`: covers design decision 4 and the error table.
- `check without a ledger stays a failure`: covers proposal item 3 and CMD-001.
- `prefix add without a ledger stays a failure`: covers proposal item 3 and CMD-001.
- `an init temporary write failure creates no ledger`: covers the error table and CMD-001
  atomicity. Skips when running as root, consistently with the existing permission tests.
- `init falls back when hard links fail with EPERM`: covers design decision 3.
- `init falls back when hard links fail with ENOSYS`: covers design decision 3.
- `init falls back when hard links fail with ENOTSUP`: covers design decision 3.
- `init falls back when hard links fail with EOPNOTSUPP`: covers design decision 3.
- `init fallback refuses a ledger created after the read`: covers CMD-010.04 in the fallback
  path and verifies that the concurrently created bytes are unchanged.
- `init reports a hard-link failure and removes the temporary`: covers the other-error row of
  the error table.

Two existing tests were strengthened, without changing their purpose:

- `CMD-010.03 project without an openspec directory` now asserts that the directory contains
  only `spec-ids.yaml`, so the successful hard-link publish removes its temporary file.
- `init refuses a dangling symlink at the ledger path` now asserts that no `.tmp-` file remains
  after the `EEXIST` refusal.

The fallback tests use a child-process `--import` hook that replaces only `fs.linkSync` at the
file-system boundary. All other file-system operations are real, and each test uses its own
temporary directory. The tests are therefore safe under parallel execution.

Review finding coverage: none, because the final review has no findings. The tests cover the
design's documented error paths, including the earlier portability risk, and the requirements
whose regression coverage was missing.

## Scoped test runs while implementing

| Command | Exit code | Result |
|---|---:|---|
| `node --test test/commands.test.ts` | 0 | 40 tests, 40 passed |
| `node --test test/cli.test.ts` | 0 | 39 tests, 39 passed |
| `npx biome lint --error-on-warnings test/cli.test.ts test/commands.test.ts` | 0 | No findings |

Each touched test module was run once before the full run. No scoped test failed or was rerun.

## Full run

Each command ran once as one blocking call with `timeout` = 1200000. Output was captured in a
log in the workflow-output directory and the end of the log was read. No command needed a
rerun.

| Command | Exit code | Result |
|---|---:|---|
| `npm run build` | 0 | TypeScript build succeeded |
| `npm run typecheck` | 0 | No type errors |
| `npm test` | 0 | 191 tests, 191 passed, 0 failed, 0 skipped |
| `npm run lint` | 0 | 34 files checked, no findings |
| `npm run sast` | 0 | 34 files, 3 rules, no findings |
| `npm run vuln` | 0 | 36 locked packages scanned, no issues |
| `node src/cli/main.ts check` | 0 | `spec identifiers: ok` |

`tasks.md` had no unticked full-run task. All its checkboxes, including task 4.1, were already
marked done, so this step did not edit `tasks.md`.

## Failures, production defects, and fixes

- Test failures: none.
- Full-run failures: none.
- Transient failures and reruns: none.
- Production defects found by the new tests: none.
- Production fixes: none.

## Requirements without tests

No CMD-001 or CMD-010 scenario touched by the change is without a test. The README work has the
manual checks recorded in task 3.1 and needs no runtime test.

The only uncovered case is not promised behavior: on a file system without hard links, a file
created between the fallback's `existsSync` and `renameSync` can be replaced. Design decision 3
and the risk table state that trade-off explicitly. Testing it would require a deterministic
hook between those two calls, and fixing it would require a production design change outside
this step's scope.

## Commit

`test: cover init failure and fallback paths` — contains the two test files and this report.

TEST: PASS