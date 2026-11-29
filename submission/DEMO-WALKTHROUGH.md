# Parchi · Isolated synthetic demo

## Start and reset

Use Docker Compose v2 and a normal browser. Use a fresh browser profile or private window for the local demo session. Verify port 3000 is free with `docker ps --filter publish=3000` and stop any instance on that port only if you own it. From the repository root run:

```powershell
docker compose -p parchi-submission-demo up --build -d --wait
docker compose -p parchi-submission-demo ps
curl.exe --fail http://localhost:3000/api/health
```

Open [localhost:3000](http://localhost:3000). For a clean retake, confirm both the project and volume below belong to this disposable rehearsal. The reset deletes this project's uploads, reviewed state, grants, tasks and sessions. Use plain `down` to pause and keep them.

```powershell
docker compose -p parchi-submission-demo ps -a
docker volume ls --filter label=com.docker.compose.project=parchi-submission-demo
docker compose -p parchi-submission-demo down --volumes
docker compose -p parchi-submission-demo up --build -d --wait
```

Reopen Home in a fresh browser session. Keep the release-review and other project volumes intact.

## Roles and files

Founder Shubham's experience managing family healthcare information inspired Parchi. The demo caregiver shares only his first name. Every family profile and medical record in this walkthrough is fictional, including Rohan. Keep the app's fictional-data labels visible while recording; do not use real family details or records.

Use a fresh volume for this checkpoint and confirm **Shubham** appears in the identity selector and Home guide before recording. The stable actor ID remains `anika`; relationship mappings and permissions are unchanged. Previously seeded volumes retain their stored profile names. Preserve those volumes and use the isolated rehearsal project above.

| Actor | Starting role for this journey |
|---|---|
| Shubham | Initial actor and primary caregiver. Can upload and review Papa's documents and create or assign a clarification draft. |
| Papa / Dev Rao | Patient and record owner. Can grant or revoke Rohan's Prescription read scope. |
| Rohan | Intended assignee. Starts without access to Papa's prescriptions. After the grant he can view reviewed prescription evidence. Task acceptance is his action. |

Use [demo-upload.pdf](../fixtures/documents/demo-upload.pdf), dated 29 November, with a documented continuation of fictional Medicine A, and [demo-ambiguous.pdf](../fixtures/documents/demo-ambiguous.pdf), dated 30 November, with Medicine Q and an incomplete action. The seed supplies earlier BP history. [demo-clarification.pdf](../fixtures/documents/demo-clarification.pdf) is only for a separate extended rehearsal. Source dates are fictional scenario dates.

## Rehearse the story

1. As **Shubham**, select Papa in **Vault → Add record** (mobile navigation **Records**). Choose `demo-upload.pdf`, click **Upload and review**, and compare the extracted Medicine A continuation and dated follow-up with the original. Check the review acknowledgement and click **Confirm reviewed facts**. Memory shows the dated upload with its source.
2. As **Shubham**, open **Ask**, select **Hindi / Hinglish**, read the speech disclosure, click the microphone and speak “पापा की बीपी वाली पर्ची दिखाओ”. Confirm or edit the transcript before clicking **Ask**. Expect Medicine A and the **Uploaded prescription** link. Open the source. Ask “Purani wali bhi dikhao” for the earlier BP follow-up prescription. “Dono mein kya change hua?” shows the earlier and later records. Keep the same identity and Ask context for follow-ups.
3. As **Shubham**, upload the ambiguous PDF. Compare the original and confirm the reviewed transcription with the action left unclear/unknown. Memory shows **Unresolved medication discrepancy**. “Papa ki BP ki dawai” also surfaces the conflict. The later document supplies no basis to assume a substitution.
4. In **Memory**, select **Draft a clarification task** on the discrepancy. Check Papa, Rohan and the evidence, acknowledge the review, select **Save draft**, then **Assign task**. As **Rohan**, open the new Care task if needed. Before the grant, the packet shows **Patient approval needed** and hides the discrepancy evidence. Use **Request record access in Circle** and **Request read access** for Papa's prescriptions.
5. Switch to **Papa** in **Demo identity** and grant **Rohan** read access for **Prescription** in Circle. Look for **Demo access granted**. Return to **Rohan** and open the assigned Care task. The scoped evidence is now available. Select **Accept responsibility** and show **Accepted · Rohan** with the conflict still unresolved. The short recording stops here.

If recognition fails or the recording setup lacks a usable mic, type the same supported questions in **Your question**, click **Ask**, and identify the typed fallback in the recording. Perform the separate [manual voice checks](../README.md#verify-microphone-and-spoken-playback) before claiming actual transcription or audible playback. Consult the [live voice smoke source](../tests/voice-smoke.mjs) and [care smoke source](../tests/care-smoke.mjs) for the verified individual flows.
