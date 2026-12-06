# ybar

ybar helps a research team collect observations at the places it has chosen to study. An administrator posts a list of field visits. Workers claim visits on their phones, follow the instructions, and submit notes, photos, or video. The administrator can see which sites still need a visit, inspect each submission, and record what each worker is owed.

Suppose you want to estimate the share of people on Delhi streets who are women. If volunteers photograph streets on their usual routes, some neighborhoods or times of day may barely appear in the data. You can sample streets and times in advance, give workers the same instructions about where to stand and which direction to face, and use ybar to track what comes back. Your choice of sites and how you handle missed visits determine what you can infer about Delhi. People or software can code the photos afterward. [Delhi study](https://github.com/geosensing/mw_survey_delhi) · [Street sampling](https://github.com/geosensing/geo-sampling) · [Route planning](https://github.com/geosensing/allocator)

## Run a field study

1. **Set up the site.** Deploy the app on a server with Docker, persistent storage, and an HTTPS domain. Create an administrator account and accounts for your workers. [Deployment guide](ybar-web/README.md)
2. **Post the visits.** Create a job with its dates, pay per task, and worker limit. Import a CSV with one row per visit. [Field guide and example CSV](ybar-web/FIELDWORK.md)
3. **Collect and review.** Workers open the site in Android Chrome and choose **Add to home screen → Install**. They need a connection to claim and submit work. An administrator reviews the evidence, pays approved workers through the team's payment service, and records the payment in ybar.

The original design uses a noise survey as its example. A worker can enter an external meter reading and attach a photo of its display. Studies that need the phone to record sound, verify the visit location, or save work offline need additional capabilities. The acceptance report shows which parts of that survey work today. [Requirements and test results](ybar-web/ACCEPTANCE.md)

## Development

The maintained application is in `ybar-web/`. Run `make ci-docker` from the repository root to build both packages and test them against a temporary database. [Local setup](ybar-web/LOCAL_DEVELOPMENT.md) · [Tests](ybar-web/TESTING.md) · [Security audit](ybar-web/AUDIT.md)

GitHub Actions runs the tests on Node 22 and 24 for each push and pull request. It then builds and starts the production container. Pushing a release tag such as `v2.0.0` publishes the tested image to GitHub Container Registry. The deployment guide covers running it on your own server. [CI and release workflow](.github/workflows/ci.yml)

The Cordova prototype in `ybar/`, the empty MySQL schema in `ybar.sql`, and the original specification document the project's history. Other proposed studies include road conditions, uncollected garbage, and bird sightings. [Original specification](ybar.pdf) · [Potential applications](potential_applications.md)

## License

The authors' changes are released under the MIT License. Third-party components retain their respective licenses. [MIT License](https://opensource.org/licenses/MIT)
