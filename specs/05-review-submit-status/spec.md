# 05 · Review, submit & status

**Covers:** brief requirements 9 (verification status tracking) and 10 (review and submit); API: session status, submit.
**Serves:** BR-1, BR-2, BR-3.
**Screens:** D4, D5, D6, D7, M7.

## Context

While the phone does the capture steps, the desktop shows live progress. When the phone is done, the desktop moves to review, the user submits, and the result is shown.

## Requirements

- R-05.1 D4 lists the steps with status (Done / In progress / Waiting), driven by the status poll (spec 02, R-02.6).
- R-05.2 M7 tells phone users to return to their computer. Single-device users go straight to review.
- R-05.3 Review shows the document type, both thumbnails, each check's result, a "Retake" link per capture, and a confirmation checkbox. Document rows come from `checks`, liveness from `livenessPassed`, and face match from `match`, all on `GET /api/session/status`. A missing or false result is not shown as passed. The desktop does not substitute its own context, and it does not pass those flags as literal `true`. When this browser has no local photo, Review loads both thumbnails from `GET /api/session/thumbnails` and shows those. The status poll does not carry image bytes.
- R-05.4 `POST /api/session/submit` moves the session to `processing`; the result arrives via the status poll.
- R-05.5 Processing that takes longer than ~2 minutes shows "Taking longer than usual".

## Acceptance criteria

- **AC-05.1** GIVEN the phone is capturing WHEN the server step changes THEN D4 updates within one poll AND the change is announced via `aria-live`.
- **AC-05.2** GIVEN each row in D4 THEN its status is shown as icon + text, never colour alone.
- **AC-05.3** GIVEN the phone reaches M7 THEN the desktop moves to D5 within one poll.
- **AC-05.4** GIVEN D5 WHEN the confirmation box is not ticked THEN "Submit" is disabled AND explains why (`aria-describedby`).
- **AC-05.5** GIVEN D5 WHEN "Retake" is used THEN the user returns to that step and other captures are kept (spec 01, AC-01.7).
- **AC-05.6** GIVEN submit WHEN processing completes THEN D7 shows "You're verified", AND the handoff token is deleted. The session record remains (`step: complete` or `error`) so the result screen can still load.
- **AC-05.9** GIVEN the phone chose a document type WHEN the desktop opens D5 THEN the title shows that type from `GET /api/session/status` (`documentType`), not a default.
- **AC-05.7** GIVEN `GET /api/session/status` returns `checks`, `livenessPassed` and `match` WHEN D5 renders THEN those rows match the status. GIVEN a check is missing or not passed THEN that row is not shown as passed.
- **AC-05.8** GIVEN the session stores a document thumbnail and a selfie thumbnail WHEN the desktop reaches review without a local photo THEN both images are those thumbnails. GIVEN no session cookie THEN `GET /api/session/thumbnails` is 401. GIVEN a stored thumbnail is missing THEN that field is null, and Review does not show a placeholder image in its place.

## API

| Method | Endpoint                  | Response                                                                                                                 |
| ------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `POST` | `/api/session/submit`     | `202 { step: 'processing' }`, or `409` when the session isn't ready (spec 11, R-11.6)                                    |
| `GET`  | `/api/session/status`     | (spec 02)                                                                                                                |
| `GET`  | `/api/session/thumbnails` | `{ document, selfie }` as `data:image/jpeg;base64,…`, or `null` when that thumbnail is missing. `401` without a session. |

## Tasks

- [x] T-05.1 D5 review: document type, thumbnails, check results, a retake per capture, and the confirmation checkbox → R-05.3, AC-05.4, AC-05.5 · verify: `pnpm test src/features/review` · files: `src/features/review/ReviewScreen.tsx`, `src/features/review/ReviewScreen.test.tsx`
- [x] T-05.2 `POST /api/session/submit` moves the session to `processing`; the mock result follows after 3–8 s → R-05.4, AC-05.6 · verify: `pnpm test src/app/api/session/submit` · files: `src/app/api/session/submit/route.ts`, `src/app/api/session/submit/route.test.ts` · gate: tests reviewed
- [x] T-05.3 D6 processing, including "taking longer", and D7 complete → R-05.5, AC-05.6 · verify: `pnpm test src/features/review` · files: `src/features/review/ProcessingScreen.tsx`, `src/features/review/CompleteScreen.tsx`
- [x] T-05.4 (P3) D4 lists the steps with an icon and text, and updates within one poll. After 30 seconds without a heartbeat it shows E8, and it returns to normal when heartbeats resume. M7 tells the phone user to go back to the computer, and the desktop then moves to review → R-05.1, R-05.2, AC-05.1 – AC-05.3, AC-02.7 · verify: `pnpm test src/features/review` · files: `src/features/review/StatusScreen.tsx`, `src/features/review/StatusScreen.test.tsx`, `src/features/review/PhoneDone.tsx`, `src/features/review/PhoneDone.test.tsx`
- [x] T-05.5 (P4) `?fail=reject` on submit → AC-06.5 · verify: `pnpm test src/app/api/session/submit` · files: `src/app/api/session/submit/route.ts` · gate: tests reviewed
- [x] T-05.6 (P6) **Tests first:** status returns `checks`, `livenessPassed` and `match`, and D5 renders those. Journey must not pass liveness or face match as literal `true` (E2E F-2, F-3) → R-05.3, AC-05.7 · verify: `pnpm test src/app/api/session/status src/features/review` · files: `src/app/api/session/status/route.ts`, `src/app/api/session/status/route.test.ts`, `src/features/start/Journey.tsx`, `src/features/review/ReviewScreen.tsx`, `src/features/review/ReviewScreen.test.tsx` · gate: tests reviewed
- [x] T-05.7 (P6) **Tests first:** `GET /api/session/thumbnails` returns the stored JPEGs for the session cookie. Desktop review uses them when this tab has no local photo (E2E N-1) → R-05.3, AC-05.8 · verify: `pnpm test src/app/api/session/thumbnails src/features/start/Journey.test.tsx` · files: `src/app/api/session/thumbnails/route.ts`, `src/app/api/session/thumbnails/route.test.ts`, `src/features/start/Journey.tsx`, `src/features/start/Journey.test.tsx` · gate: tests reviewed
- [x] T-05.9 Define "closed" on success in the spec → AC-05.6 · verify: spec review · files: `specs/05-review-submit-status/spec.md`
- [x] T-05.8 **Tests first:** persist `documentType` on the session and show it on desktop review → AC-05.9 · verify: `pnpm test src/app/api/session/status src/features/review` · files: `src/app/api/session/status/route.ts`, `src/features/capture/DocumentJourney.tsx`, `src/features/start/Journey.tsx` · gate: tests reviewed
