# Crafticulum 3.00 release review

**Recommendation** Keep the current PHP host, file formats, URLs and sign-in. Replace high-traffic screens in stages. The first preview covers the teacher workspace, navigation, registers and export lifecycle. It includes the offline and class import work from PR #1. The production package retains the existing records and requires no data migration.

## Try the build

Run `python3 .github/preview.py /tmp/crafticulum-preview` from the repo root with Python 3.10 or newer. The build produces two separate files.

- Open **Crafticulum-3.0-preview.html** in a recent browser. Use Quick find, type 0043, open the learner and take a register. All records are fictional and reset on reload. Online services, external links, authentication and real exports are unavailable in this demo.
- **Crafticulum-3.0-preview-php.zip** is the complete PHP package for a separate staging host. Extract at the root of an empty, access-restricted subdomain running the same PHP extensions as 2.65. It excludes real settings and data. Use a separate test configuration, test email delivery and sandbox billing. Keep auto-update off on staging. Never point this copy at the production data directory or overlay this preview on the live site.

Production uses build 300. The optional demonstration build carries separate preview metadata. The production ZIPs exclude the demo adapter and CI fixtures. The GitHub deployment workflow is unchanged.

## Release review

The 2.65 release contains 207 files, including 34 PHP files, 45 HTML files and 86 JavaScript files. The review covered the file inventory, static references, module graph, client and server action names and selected runtime paths. End-to-end checks are limited to synthetic data. No customer records, paid calls or production writes are needed.

| Area | Evidence and decision | Remaining release test |
| --- | --- | --- |
| Startup | The signed-in app imported 68 modules. Defer specialist screens and retain the register on first load. Check the import graph and gzip size in CI. | Measure real sign-in and first navigation on a low-end phone with a cold cache. |
| Teacher workflow | Today now points to the current or next class. Quick find opens pages, lessons, groups or a learner by reference. Deep links preserve encoded punctuation. | Test with a cover teacher, a large college and keyboard-only users. |
| Registers and attendance | Coalesced saves previously left earlier callers waiting forever. Serialise writes per register and retain local edits during failed or stale refreshes. | Test two devices editing the same register, offline reload and network loss during sign-out. Old unowned pending edits need supervised recovery before rollout. |
| Class lists and markbooks | PR #1 handles namesakes, quoted CSVs, mixed alphabets and duplicate references. The 3.0 preview keeps existing learner IDs and criterion keys. | Compare reference IDs, marks, VT results and attendance totals before and after on anonymised fixtures. |
| Planning, lesson generation and exports | The new lesson view still uses an embedded classic engine. Cancel work when changing lessons and ignore replies from a previous frame. Keep the original templates and generation code. | Build a test sequence. Compare a generated PPTX, lesson plan, worksheet and quiz with their expected content. Check AI timeouts and retry costs using test accounts. |
| Second Marker and internal verification | Marking still uses the existing combined-unit criteria, evidence and IV forms. Its module now loads on demand. | Compare a known submission and resubmission with a lecturer-approved example. Check staff notes remain separate from student feedback. |
| Students, quizzes and hand-ins | Preserve the student page, quiz room, hand-in endpoints and link formats. | Run two fictional student sessions through submit, close, reopen and teacher review. |
| Institutions, accounts and billing | Keep the current auth, department and payment contracts. Literal calls to 25 store, 64 auth and 5 drive actions have corresponding names in the server files. That check only covers naming. | Use separate staging accounts for teacher, lead and administrator roles. Verify department changes and a sandbox subscription lifecycle. |
| Public pages, accessibility and mobile | Local HTML asset references resolve. Quick find has keyboard controls and an accessible dialog. | Check screen-reader focus, zoom, mobile navigation and public-page performance on staging. |
| Release, backups and rollback | The production check compares ZIP filenames. The preview builder also compares each generated entry byte for byte with its input after cache tagging. | Rehearse restoring a backup on staging, verify counts, then package a separately approved production version. |

## Release sequence

1. **Staging pilot** Validate the above journeys on a separate host with artificial data. Record load times, errors and export results by browser.
2. **Data compatibility** Compare anonymised records and generated files against 2.65. Resolve any pending legacy queue on the original device before updating. Test a restore into an empty environment.
3. **Controlled release** Compare both production archives with the same source revision, including the extracted bytes. Retain the previous application package and a separately verified data backup. Pause promotion on missing marks, failed sign-in, account mix-ups or broken exports.

## Checks

Run `node --test .github/regression.test.mjs` and `node --experimental-vm-modules --test .github/preview.test.mjs`. On the Linux CI runner, `bash .github/check-release.sh` also boots a temporary PHP site and runs the synthetic Chrome journeys. The browser fixture is only added to a temporary copy. It never enters the PHP ZIP.
