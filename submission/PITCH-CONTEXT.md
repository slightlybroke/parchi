# Parchi · Pitch inputs

## 1. Problem and solution

One person often becomes the family’s point of contact for prescriptions, appointment details and next steps. Parchi connects the original document, reviewed history, a patient-approved view and a specific handover. The demo shows a caregiver recovering an older source and passing a clarification responsibility to a sibling while the clinical question stays open.

## 2. Target users and potential market

The initial audience hypothesis is Indian families that coordinate recurring outpatient visits or prescription follow-ups across more than one caregiver. Start with a primary record keeper, a parent who controls sharing and a sibling who sometimes steps in. Hindi/Hinglish and English are useful starting interaction modes to validate with this group. Neighboring segments to investigate include adult children coordinating care remotely and families who split follow-up duties across households. External market sizing and demand research are pending. There are no measured adoption, revenue, interview or usability figures for the release.

## 3. Technology and resilience

Next.js, FastAPI, SQLite, private local files and a bounded PDF text parser run with Docker and no application credentials. Retrieval is deterministic and has no paid model dependency. Browser recognition is optional and may use an external browser-managed service. If recognition fails, becomes unavailable or changes pricing or access terms, supported text entry uses the same server flow. Manual review supports scans and images. The app hides protected views during failed authorization refresh and retries the API. Current single-host deployment and local data require a separate operational design before any real-care launch. See the [technical brief](TECHNICAL-BRIEF.md).

## 4. Initial acquisition and launch hypothesis

After approval, use the public demo and repository to invite small groups of family caregivers to try the synthetic handover. Seek opt-in recruitment through caregiver communities and local patient-support groups. Start with guided sessions around finding a known record, checking its source, granting limited access and accepting a task. Measure task completion, elapsed time, permission comprehension and when people choose text over speech. These are proposed measures. Actual usability, willingness to use and repeat-use research remain pending. Verify real identity, data protection and operational requirements before inviting real records.
