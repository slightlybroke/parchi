# Parchi | repository instructions

Parchi (पर्ची) is a fresh, voice-first family health management prototype for the Scaler × Wispr hackathon. Tagline: “Your family's health, on record.” Mission: “Care shouldn't depend on one person.” Do not copy the earlier Caren project.

## Read before editing
- `docs/PRODUCT.md`: scope, workflows, acceptance criteria.
- `brand/BRAND.md`, `brand/tokens.css`, `docs/UX.md`: identity and UX rules.
- `docs/ARCHITECTURE.md`: proposed technical architecture and safety invariants.
- `docs/BUILD.md`: milestones and release gates.
- `docs/HACKATHON.md`: submission constraints.
- `docs/DECISIONS.md`: update for substantive decisions; `docs/STATUS.md`: update after every milestone.
- `prompts/START-HERE.md`: phased instructions for the human operator; do not execute every phase automatically.

## Working agreements
- Implement only the requested milestone. Inspect files and existing changes before editing; preserve user work. Prefer small, testable slices. Never fabricate test results or claim a feature works if not executed.
- Make the app functional without secret keys or a `.env` file. Default Docker Compose serves the actual main screen on port 3000. Document optional providers; never add required secrets to the boot path. Use synthetic records only in demo mode. No real patient data, secrets, generated credentials, or identifying information in the public repo.
- Prefer Next.js/TypeScript, Tailwind, custom accessible primitives, FastAPI/Python, SQLite and a persistent volume; verify compatible pinned versions before choosing. No external service is required for the core experience. Avoid unnecessary infrastructure. If changing the stack, explain and record the decision.
- Treat external AI and OCR output as untrusted proposals. Never infer a medicine is stopped just because it is absent from a later prescription. No diagnosis, treatment recommendations, medication substitutions or invented clinical instructions. Surface uncertainty and refer unresolved questions to a qualified clinician/pharmacist. Display actual source document links for record-based claims.
- Resolve identity and authorize access server-side before reading protected information, including search, files, exports, citations and LLM context. Default deny; distinguish patient consent, caregiver acceptance and clinical confirmation. Demo identities are fictional and explicitly simulated. Do not present prototype authorization as production security.
- All writes require appropriate authorization and explicit confirmation where consequential. Keep immutable original documents and append-only reviewed facts/events (corrections reference earlier records). Never allow the LLM to directly modify state or authorize access.
- Use responsive, accessible UI, meaningful empty/loading/error/restricted states, and the brand tokens. Do not introduce generic AI gradients, fake charts, decorative dashboards or unlabelled mock content. The microphone is an entry point, not the entire product.
- Run relevant tests and a build where possible; state exact commands and failures. Maintain README setup instructions and record what was actually completed. Do not push, deploy, publish, or spend money without explicit instruction.
