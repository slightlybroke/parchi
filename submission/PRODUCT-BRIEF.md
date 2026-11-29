# Parchi · Product brief

**Your family's health, on record.** Care shouldn't depend on one person.

A family often relies on one person to find prescriptions, reconstruct what changed and coordinate the next visit. Parchi gives the patient a way to share a defined category of records and gives another caregiver enough evidence to take on a specific responsibility. The release candidate uses a fictional household.

| Module | Implemented in the release candidate |
|---|---|
| Vault | Upload a PDF, JPEG or PNG, keep the original private, review supported PDF text proposals or enter fields manually, and confirm a dated fact against the source. |
| Memory | View reviewed events in date order with original evidence, revisions and unresolved discrepancies. A later record's silence never establishes a stop. An authorized reviewer can record clarification attributable to a separate reviewed source. |
| Ask | Resolve family relationships relative to the acting identity and retrieve authorized reviewed facts with original links. Supported English, Hindi and Hinglish phrasing can refer back to earlier results and compare prescriptions. Browser voice fills an editable input. Typed questions use the same retrieval. |
| Circle | Let the simulated patient grant or revoke read access for a caregiver by record category. An access request and a patient grant are distinct actions. The server rechecks permission on protected reads. |
| Care | Draft, assign, accept, complete or cancel a responsibility with recorded transitions. Handover packets show evidence within current scope. A reviewed clarification can be linked. Authorized users can print a scoped visit summary from the browser. |

Shubham uploads Papa's prescription, compares the extracted fields with the original and confirms the review. Memory records a dated event and Ask can cite it. Papa gives Rohan Prescription read access so he can retrieve the new and earlier records. A later incomplete note raises a discrepancy that Shubham can turn into a clarification task. Rohan accepts responsibility and can link reviewed supporting evidence before completing the task. Clinical confirmation remains a separate Memory action backed by a reviewed clinician source. Assignment conveys responsibility, and Circle controls record access independently.

The data and identities are simulated. Real uploads, review, evidence retrieval, category checks and task transitions run against the local API. Automated browser tests substituted speech APIs for their integration checks. Physical transcription, audible playback and human visual acceptance are pending. See the [limits and deferred work](LIMITATIONS.md).
