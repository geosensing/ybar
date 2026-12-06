# Modernization audit

The baseline is commit `47ab254` on the default branch. Its Node 24 build and existing backend tests passed. Installing the locked dependencies reported 20 backend findings (18 moderate, one high, one critical) and 15 frontend findings (11 moderate, three high, one critical). Counts include development dependencies and transitive packages. npm may report several dependent packages for one advisory.

| Area | Finding in the baseline | Change and evidence |
| --- | --- | --- |
| Accounts | Public signup accepted an administrative role. Signing and verification used a published fallback key. The seed installed predictable credentials. | Signup accepts workers only. Startup requires a signing key and rejects known demo logins in production. The account provisioning command runs on the server. The browser access suite checks both accepted and denied registrations. |
| Browser sessions | The browser kept two copies of a bearer token in local storage. | The browser uses an HTTP-only, same-site cookie, secured over HTTPS in production. The server verifies current account membership and session version. Password changes invalidate older sessions. |
| Worker privacy | Task lists, detail pages, and static file URLs exposed another worker's submissions. The admin review page used list data that omitted attachments. | Task queries restrict worker visibility. The file route checks ownership or admin role on each read. Review loads the selected submission's files. Browser tests compare the retrieved photo bytes and check access from three account contexts. |
| Task accounting | Review updated task status, payment, and points in separate writes. A failure could record approval before crediting the worker. Assignment did not enforce the job's open dates. | Review and submission use SQLite transactions. A conditional assignment checks the date and worker limit in the same write. A regression test interrupts the points write and requires the task to remain submitted with zero payments. |
| Field values | The task creation route converted coordinates of zero to missing values. CSV accepted partially numeric or out-of-range coordinates. Jobs could carry negative pay. | Validate coordinates, pay, counts, and date ranges. A browser API test creates a task at (0, 0) and checks the stored values. |
| Build and delivery | The legacy Android project depended on Ionic 1, AngularJS, and Cordova plugins. Web CI tested a development server. | The maintained web application supplies Android Chrome installation. Playwright runs against the compiled release frontend and API. CI checks the production container and tags deliver it to GHCR. |

Both modern application lockfiles passed npm audit after the update. This check covers published npm advisories. The production image is built exclusively from the web application. Its build context excludes local databases, uploads, environment files, and the legacy tree.

The root `ybar.sql` now contains the 20 empty historical table definitions. The 28 data inserts, dump metadata, and historical auto-increment counters have been removed. CI checks the exact reviewed schema before building. Earlier public Git history includes email addresses and password hashes. Treat those as exposed and rotate any affected credentials still in use.

The Android check uses Chromium's installation diagnostics and Pixel 7 emulation. Actual installation, photo selection on a handset, HTTPS termination, backups, and field connectivity depend on the deployment. The app records payment decisions for manual processing.
