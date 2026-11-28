# Release checklist

## Engineering acceptance

- [x] Review the feature freeze and fictional seed. Retain the existing review volume.
- [x] Verify that only the web service publishes port 3000.
- [x] Build and run the 24-test backend regression suite.
- [x] Pass frontend lint, TypeScript and production build.
- [x] Bring up an isolated Git snapshot with new volumes on the default port, without keys or an environment file.
- [x] Verify the live golden journey, repeated consent checks, actual API recovery and restart persistence.
- [x] Review nine core screens at four viewport widths, and capture desktop and mobile screenshots.
- [x] Exercise voice controls and errors with mocks, then attempt native listening separately.
- [x] Inspect pinned dependencies, Dockerfiles, Compose settings and tracked demo assets.
- [ ] Human acceptance of the evaluator and golden user journeys.
- [ ] Physical Hindi, Hinglish and English transcription and actual audible playback using the [manual protocol](README.md#verify-microphone-and-spoken-playback).
- [ ] Human spot check of PDF preview and browser print in the evaluator's browser.

## Submission preparation

- [x] Prepare the [Phase 7A submission packet](submission/SUBMISSION-CHECKLIST.md) against the approved Phase 6 candidate.
- [x] Review tracked files and documentation links for public readiness.
- [ ] Rehearse the scripted journey in a disposable synthetic workspace and time the final cut.
- [ ] Project owner confirms the repository license and release approval.
- [ ] Public GitHub URL · pending publication approval.
- [ ] Public or unlisted product demo video up to three minutes · pending recording and publication approval.
- [ ] Pitch deck PDF with selectable text and the required topics · pending preparation.
- [ ] Actual Wispr Flow development-use evidence · pending owner confirmation where applicable.
- [ ] Optional live URL · pending deployment decision.
- [ ] Validate public links in an incognito session and submit after separate approval.

See the [release report](docs/RELEASE-REPORT.md) for verification boundaries and [hackathon brief](docs/HACKATHON.md) for submission requirements.
