# Parchi · Release boundaries

| Status | Boundary |
|---|---|
| Implemented | Local synthetic workspace with real persistence, source-linked reviews, category grants, bounded Ask and explicit handover transitions. Consent changes apply to new reads and are detected by UI refresh. Copies already delivered, printed or saved cannot be recalled. |
| Simulated | Fictional records, identities, facilities and clinician-attributed sources. Anyone using the demo can select its personas. The demo exercises authorization logic with no production identity proof, clinician authentication, clinical validation or healthcare compliance claim. |
| Mocked in automated checks | Recognition success and errors, spoken response controls and print-dialog interception in browser tests. The backend flows and browser-generated test PDF were real. |
| Manually unverified | Physical Hindi, Hinglish and English speech transcription, audible local playback, human visual/evaluator acceptance and human PDF preview/print checks. A native Chrome probe reached listening without speech. Measured speech accuracy and actual usability are pending. |
| Input and retrieval limits | One file per upload and one medication event or observation per review. 8 MiB, 20 PDF pages and 12 million image pixels. Native labeled PDF text extraction only. Scans, handwriting and image-only records require manual review. Bounded supported phrasing and follow-up context. The app may abstain when the intent, patient or evidence is unclear. |
| Clinical boundary | The timeline describes documented actions. It leaves ambiguous changes open for a qualified clinician or pharmacist and offers no diagnosis, treatment advice or substitutions. |
| Future | Production identity, consent and operational protections, broader language validation, scanned-document OCR and handwriting support. |

See the [recorded release evidence](../docs/RELEASE-REPORT.md).
