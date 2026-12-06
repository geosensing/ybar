# Test ybar

Run `make ci-docker` from the repository root for the complete check in a standard Node 24 Debian container. It copies the app source into an ephemeral container and installs dependencies there. On a Linux development host with Node and browser system dependencies available, `make ci` runs the same script directly.

The script uses the committed npm lockfiles, checks both dependency trees against the npm advisory database, builds both applications, type-checks the browser tests, and runs Jest and Playwright. Jest uses in-memory SQLite databases. Playwright starts the compiled application on port 3001 with a fresh temporary database, media directory, signing key, and generated demo passwords. It removes its fixtures on shutdown.

The browser suite covers job creation, task assignment, photo submission, review, points, payments, account privileges, and private media access. Its Android project runs Chromium with the Pixel 7 device profile. It checks Chromium’s installation criteria, sign-in, mobile navigation, and recovery after reconnection. A mobile worker claims a visit and submits a note, a PNG photo, and an MP4 video. A reviewer plays the MP4 to the end, retrieves both original files, approves the visit, and marks its $20 payment as paid. The worker then sees that amount and status in the payment history. A physical-device acceptance check consists of installing the HTTPS site from Chrome, signing in, selecting a photo from the phone, submitting it, and opening it as a reviewer.

CI runs the suite on Node 22 and 24, then builds the production container, starts it with an empty data directory, and fetches the health endpoint, manifest, and a frontend route. Version tags publish that tested image to GitHub Container Registry. Dependabot checks npm packages, base images, and workflow actions weekly.

Jest's dependency tree requires overrides for `glob` and `minimatch` while its transitive version ranges select releases with security advisories. Recheck the overrides when updating Jest, including its coverage mode.

The [product acceptance report](ACCEPTANCE.md) compares the Delhi survey in the original specification with observed behavior. Run `npm run test:prd` in the frontend to include the three outstanding requirements in the result.
