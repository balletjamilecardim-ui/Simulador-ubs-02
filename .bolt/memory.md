# Project memory

## Product intent & audience

- Serious game (Vite + React) simulating UBS (primary care) clinical consultations in Brazilian Portuguese.
- Player completes patient consultations: makes diagnoses, decides conduct, consults team professionals (ACS, enfermeiro, dentista), forwards follow-up activities, and can finish the attendance.
- Progression system includes points and medals (e.g., "Trabalho em Equipe") shown in a Progressão tab with progress bars and unlock at goal.
- Includes a Território tab for home-visit demands: demands can be auto-generated from consultations and forwarded to an adequate professional for execution.

## Brand personality & voice

- Educational-simulation tone; in-game user-facing text in Brazilian Portuguese.
- Feedback is explanatory: congratulates team consultation, explains point losses for incorrect diagnoses/conducts.

## Visual design & UX direction

- Game shell (`GameShell.tsx`) with panels/tabs, including "Equipe" and "Progressão" tabs; `RecordModal.tsx` for the consultation/record flow.
- Floating badge-style pop-ups ("medalhinha") for in-the-moment feedback: golden badge for team professional advice (nurse, ACS, dentist) and congratulations; red badge for point-loss errors. Badges appear at top of screen and auto-dismiss after a few seconds.
- Guarded flows: finishing without required prerequisites is blocked with an explanatory message rather than silently failing.
- Território tab shows a demands section (with forwarding to professional) alongside registered visits.

## Decisions, constraints & rationale

- Structure: state/rules in `src/state/ubsState.ts`; panels in `src/panels/AreaPanels.tsx`; shell in `src/GameShell.tsx`; modal/badges in `src/RecordModal.tsx`; types in `src/types.ts`; patient data in `src/gameData.ts`.
- Diagnosis and conduct are single-choice with no retries (attempts mechanic explicitly removed): wrong choice deducts −30 immediately with a warning; −60 if both wrong. Penalty applied once per decision; score never negative; loss explained.
- Consulting all three team professionals once per consultation grants points toward the team-work medal; finishing without them is blocked. Forwarding follow-up activities in the Equipe tab awards points once per action; medals are unique with progress bar.
- **Auto home-visit demand (test scenario)**: patient Dona Maria do Carmo is the test profile with condition "acamada, com dificuldade de locomoção" needing domiciliary follow-up, origin = consulta médica. Finishing her consultation auto-creates a `VisitDemandRecord` (pending) in Território — no manual registration. Deduplication: an equivalent pending demand is reused, never duplicated. Demands can be forwarded (e.g., to ACS) and appear as a task in Equipe to complete via the existing flow. Serves as the baseline integration test; must not duplicate records or alter real patient history.
- Verification steps: typecheck and production build before considering changes done; preview error overlay indicates compile errors.

## Open questions & assumptions

- Exact medal point targets and full medal list beyond "Trabalho em Equipe" not yet confirmed.
- Whether penalties should differ per case difficulty is untested/undefined.
- User feedback pending on the badge pop-up styling/duration.
- In-game validation of the auto home-visit demand flow (Dona Maria do Carmo → Território → Equipe) still pending from the user.