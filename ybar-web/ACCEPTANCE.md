# Can ybar Run the Study in the Specification?

A research team needs an observation for each place and time in its sample. If a visit is missed, the team needs to know which one. If a worker submits evidence, the reviewer needs to know which assignment it belongs to and whether the worker has already received credit. A successful file upload answers only one of those questions.

The 2017 specification illustrates the problem with a Delhi noise survey. An administrator imports 1,000 visits. Each worker can claim up to ten, collect evidence at the assigned time, upload when Wi-Fi returns, and redeem points after review. The online assignment and review workflow works. The complete noise-survey workflow still has gaps that matter in the field. [Original specification, pp. 1–5](../ybar.pdf)

## Acceptance Tests We Ran

The test uses synthetic coordinates and a meter reading supplied by the fixture. It checks the application's handling of those observations. Sampling quality, sensor accuracy, and whether a person actually visited the site require separate evidence.

| Requirement | What would pass | Observed result |
| --- | --- | --- |
| Preserve the plan (pp. 1, 5–6) | Match all 1,000 imported tasks to the CSV by visit title. Compare each coordinate and both ends of its scheduled window. | **Passed after repair.** A separate date column previously disappeared when a row also had start and end times. All 1,000 now match. The worker can read the coordinates and schedule on the task, including a site without a place name. |
| Limit claims (pp. 1, 3) | A worker can claim ten visits from the job. The eleventh stays available. | **Ten accepted, eleventh declined** with HTTP 409. The server enforces the limit per worker per job. |
| Return evidence for the right visit (pp. 1, 4–5) | Submit a note and a photo in the worker UI. As the reviewer, retrieve the same note and bytes for that worker and task. Another worker must be denied. | **Passed.** The admin received the original image bytes. Separate access tests denied another worker both the submission and its media. |
| Credit approved work (pp. 2, 4–5) | Approval at a rate of 20 creates one pending payment of 20. A failed points write must leave the submission reviewable and create zero payments. | **Passed.** Tests also cover rejection, a five-point rating, and the worker's points balance. An administrator records an external payment as paid. |
| Expire a claim after the job ends (p. 3) | Close the job after assignment. A late submission must be declined. | **Failed.** The server accepted the submission with HTTP 200. It checks dates when a worker claims a task. |
| Collect sound (p. 3) | An assigned worker can at least submit an existing, valid WAV recording. A phone-based noise study would additionally need a specified measurement method. | **Failed at upload.** The server returned HTTP 415 (unsupported media type). A typed meter reading and a photo of the display work. |
| Preserve fieldwork until reconnection (pp. 1, 3–4) | Open an assignment online, enter a note offline, close the page, reconnect, and reopen the same task. The note must still be there to submit. | **Failed.** The reopened note was empty. The separate Android installation test passed offline navigation to the reconnect page. |
| Deploy a working service (p. 1) | Start from an empty database, provision an admin and worker, sign in, and install the site from Chrome. | **Partly verified.** Both accounts signed in to a fresh production container. Chromium accepted the install manifest under Pixel 7 emulation. A physical handset and the team's public HTTPS endpoint still need a field check. |

One example from the fixture is **Stop 1** at latitude **28.60000**, longitude **77.21000**. Its CSV row supplies the test date, **09:00**, and **09:15** separately. The stored start and end each include that date. Those are the scheduled times. The server also records when it receives the submission. Neither value establishes when the meter reading was taken.

## Requirements Beyond Those Tests

| Original requirement | What the current implementation provides | Acceptance check still needed |
| --- | --- | --- |
| Worker signup, recovery, and device management (pp. 2, 6) | Worker registration, profile edits, password changes, and device management have API routes. The home screen offers sign-in. The profile lists registered devices. | Have a new worker sign up from the home screen, recover a forgotten password by email, and register or remove a handset from the UI. |
| Eligibility and job management (pp. 2–3, 5) | Workers browse active jobs. The availability query uses job dates and status. Admins can create jobs and import tasks. Edit and delete routes exist. | Give workers different location or device eligibility and compare their job lists. Test admin search, pagination, and finding an inactive job. The current listing query selects active jobs for both roles. |
| Sensor capture and provenance (pp. 3–4, 6) | An authenticated submission links the task, job, and worker to notes and uploaded media. Site coordinates come from the study plan. | On a handset, record the required sensor, capture time, device ID, and measured location with consent. Compare the resulting observation with a known reference and the assigned visit window. |
| Offline storage and upload (pp. 3–4) | The app can open a reconnect page. It has no persistent submission queue. | Queue two distinct tasks, restart the phone, reconnect, and check that each uploads once with its own media. Confirm local copies are cleared only after server acknowledgment. |
| Redeem points and notify the worker (p. 4) | The reimbursement route requires Paytm details and a minimum balance of ten points. It records a request and deducts the points. Staff handle money transfers. | Use a payment-provider sandbox to reconcile one external payment to one request, including a retry and failed transfer. Confirm delivery of the worker notification. |
| Support and job notifications (pp. 2–3) | The core assignment and review screens are present. | Exercise a worker-to-coordinator support channel and a new-job notification on a real device. The specification describes new-job push notifications as optional. |

The implementation also differs from the architecture proposed on page 1. It uses Express, SQLite, and volume-backed media. The browser authenticates with an HTTP-only session cookie. The API accepts signed bearer tokens. Teams that specifically require OAuth2 integration will need that capability separately.

## Reproduce the Assessment

Run `make ci-docker` at the repository root for the online release checks. It includes the 1,000-stop scenario, the browser workflows, and the backend regression tests.

For the broader PRD checks, build both packages, install the Playwright Chromium browser as described in the test script, then run `npm run test:prd` in `ybar-web/frontend`. It starts its own test server and disposable database. This command returns a failing exit code while any of its product requirements are unmet. At this assessment the online field-plan scenario passed and the expiry, sound-upload, and offline-note checks failed. [Field-plan test](frontend/e2e/field-plan.spec.ts) · [Full-PRD probes](frontend/e2e/full-prd.spec.ts) · [Release checks](TESTING.md)
