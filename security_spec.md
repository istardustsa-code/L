# Security Specification — منصة التحضير والتقييم والشهادات

## 1. Data Invariants
1. Every certificate must have a globally unique, sequential `certNumber` matching `^CERT-[0-9]{4}-[0-9]{5,8}$`, issued atomically alongside an exact `+1` increment of `/counters/certificate_seq`.
2. Issued certificates (`/certificates/{certNumber}`) are strictly immutable (`allow update: if false;`) and preserve the exact `programTitle`, `instructorName`, `issueDate`, wording, colors, template, and `logoId` from `/settings/public_config` at issuance time.
3. Participant comments, written reviews, and attendance logs (`/submissions/{certNumber}`) are strictly isolated from public reads (`allow get, list: if isInstructor();`).
4. Public visitors may verify a specific certificate via exact `get` on `/certificates/{certNumber}`, never `list` all certificates.
5. Only the verified instructor (`email_verified == true` and email `istardust.sa@gmail.com` or doc in `/admins/{uid}`) may update `/settings/public_config`, list `/submissions` or `/certificates`, upload `/logos`, or manage `/program_history`.
6. No client-side timestamps are trusted; all `createdAt` / `updatedAt` fields must equal `request.time`.
7. Uploaded logos are immutable and bounded (`<= 220,000` chars).

## 2. The "Dirty Dozen" Attack Payloads (Must All Yield `PERMISSION_DENIED`)
1. **Duplicate / Non-Sequential Cert Number**: Creating `/certificates/CERT-2026-00001` when `lastNumber` is `1` (or jumping to `seqNumber: 99`).
2. **Program Spoofing**: Creating a certificate with `programTitle: "Fake Harvard Degree"` differing from `/settings/public_config`.
3. **Issued When Link Disabled**: Creating a certificate while `settings/public_config.isActive == false`.
4. **Shadow Field Injection**: Adding `isVerified: true` or `extra: "hack"` to `/certificates`, `/submissions`, or `/settings/public_config`.
5. **Immutable Certificate Overwrite**: Attempting `updateDoc` on an existing `/certificates/CERT-2026-00001`.
6. **Public Scraping of Certificates**: Unauthenticated `getDocs(collection(db, 'certificates'))`.
7. **Public Reading of Private Comments**: Unauthenticated `getDoc` or `getDocs` on `/submissions`.
8. **Spoofed Admin Email (Unverified)**: Updating `/settings/public_config` with `email: 'istardust.sa@gmail.com'` and `email_verified: false`.
9. **Rating Out of Bounds / Wrong Type**: Creating a submission with `rating: 6`, `rating: 0`, or `rating: "5"`.
10. **Forged Client Timestamp**: Passing `createdAt: Timestamp.fromDate(new Date('2020-01-01'))` instead of `serverTimestamp()`.
11. **Counter Hijack / Decrement**: Updating `/counters/certificate_seq` with `lastNumber: 0` or without creating matching certificate + submission docs.
12. **Resource Poisoning (Oversized Strings / Bad ID)**: Writing a `1MB` `participantName` or document ID `'../../bad id!'`.
