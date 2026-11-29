# Fictional demo walkthrough

[Watch the final YouTube demo](https://youtu.be/bEoya0y9wEQ).

**Every family profile, prescription and clinician-attributed source is fictional. Use synthetic records only.** Shubham is the demo caregiver, Papa is the patient, and Rohan is another caregiver. Selectable demo identities simulate roles; they are not real authentication.

## Start

Run `docker compose up --build` and open [localhost:3000](http://localhost:3000). No .env or API keys are needed. A new Docker volume initializes the synthetic family automatically. For an independent walkthrough, use `docker compose -p parchi-demo up --build` while port 3000 is free; a new project gets its own volume. `docker compose -p parchi-demo down` stops that instance without deleting its data.

## Golden journey

1. **Upload a prescription.** As **Shubham**, select Papa in **Vault → Add record** (mobile: **Records**). Upload [demo-upload.pdf](../fixtures/documents/demo-upload.pdf), dated 29 November. It records a fictional Medicine A continuation.
2. **Review evidence.** Compare the patient, date and extracted fields with the original. Confirm the review acknowledgement, then choose **Confirm reviewed facts**. Extraction is a proposal, not a clinical verification.
3. **Update health memory.** Open **Memory** to see the dated reviewed event and its source. Drafts remain outside this history until reviewed.
4. **Ask Parchi.** As Shubham, choose **Hindi / Hinglish** and ask “पापा की बीपी वाली पर्ची दिखाओ” or type “Papa ki BP ki dawai”. Check or edit a voice transcript before submitting. Open the cited prescription. Try “Purani wali bhi dikhao”, then “Dono mein kya change hua?” without switching identity or clearing context. English queries such as “Show Papa's latest prescription” are also supported.
5. **Surface a discrepancy.** Upload [demo-ambiguous.pdf](../fixtures/documents/demo-ambiguous.pdf), dated 30 November. Review it with the action left unclear/unknown. Memory and Ask show an unresolved medication discrepancy. A newer note does not establish a medication substitution.
6. **Request and grant consent.** From the discrepancy, choose **Draft a clarification task**, check Papa, Rohan and the evidence, acknowledge the review, save the draft and assign it. Switch to **Rohan**: the task shows **Patient approval needed** and hides protected evidence. Request Prescription read access in Circle. Switch to **Papa**, grant Rohan that scope, then return to Rohan.
7. **Hand over care.** Open the assigned task and its now-authorized evidence, then choose **Accept responsibility**. The handover records who accepted; the medical discrepancy stays unresolved. Task completion is a separate explicit action and does not establish clinical confirmation.

## Extended checks

- As an authorized reviewer, upload and review [demo-clarification.pdf](../fixtures/documents/demo-clarification.pdf). Rohan can link that reviewed source to the accepted handover and complete the task. Shubham can separately record source-backed clinician confirmation in Memory. The source and clinician attribution are simulated.
- Open **Doctor visit summary** from Care, review its scope notice, and select **Print or save PDF**. Access is checked again before printing. Copies already saved or printed cannot be recalled.
- As Papa, revoke Rohan's Prescription access. Switch back to Rohan and retry Ask and source access: protected evidence must be denied. Assignment or prior acceptance does not override revocation.
- Reload the app or restart both services with the same volume to check persistent reviewed records and task history.

## Voice and fallback

Use a browser exposing Web Speech Recognition, such as supported desktop Chrome configurations, on localhost or HTTPS. Read the disclosure, allow microphone access and speak fictional details only. Try Hindi/Hinglish and English, edit the transcript, submit and inspect the cited source. Try **Play summary**, **Stop playback** and **Mute spoken responses** where a local voice is available.

Decline microphone permission or use an unsupported browser to try the typed fallback. Browser speech may depend on an external service. Automated speech tests use mocks; physical transcription and audible playback need human verification. See [verification commands and prototype limitations](../README.md#verification).
