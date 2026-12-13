# Firebase Storage Assessment

**Date:** 2026-07-27
**Trigger:** Firebase Console shows Cloud Storage **not enabled** for project `bnei-sakhnin`
(displays "Get started"), so there are no production Storage rules to export.
**Status:** **Storage deployment is BLOCKED.** See §7 for the enforcement applied.

---

## 0. Correction to my earlier report

I previously described "two legacy upload locations". That was imprecise — it counted _files
importing `FirebaseStorage`_, not call sites. There are **two files but five Storage call
sites**, four of which write.

| #   | Purpose                                  | File                       | Lines   |
| --- | ---------------------------------------- | -------------------------- | ------- |
| 1   | Upload user avatar                       | `ProfileDetails.swift`     | 299–306 |
| 2   | Upload main content image                | `AdminDashboardView.swift` | 619–640 |
| 3   | Upload extra content images              | `AdminDashboardView.swift` | 643–684 |
| 4   | Upload content video                     | `AdminDashboardView.swift` | 687–706 |
| 5   | **Delete** content image (not an upload) | `AdminDashboardView.swift` | 333–353 |

---

## 1. Exact source locations

### 1.1 Avatar upload — `ProfileDetails.swift:283–313`

```swift
// ProfileDetails.swift:299
let ref = Storage.storage().reference()
    .child("users/\(uid)/profile.jpg")
let metadata = StorageMetadata()
metadata.contentType = "image/jpeg"

do {
    _ = try await ref.putDataAsync(payload, metadata: metadata)   // :305
    let url = try await ref.downloadURL()                          // :306
    try await Firestore.firestore().collection("users").document(uid)
        .setData(["photoURL": url.absoluteString], merge: true)    // :307-308
    photoURL = url.absoluteString
} catch {
    errorMessage = "Failed to upload photo: \(error.localizedDescription)"   // :311
}
```

- Path: `users/{uid}/profile.jpg`
- Bucket: **default** (from `GoogleService-Info.plist`)
- Trigger: `.onChange(of: selectedPhotoItem)` at `ProfileDetails.swift:269–276`
- Picker: `PhotosPicker` at `ProfileDetails.swift:108`
- Client-side resize to 900 px, JPEG q0.85 (`:292–297`) — the only upload path that constrains
  size at all.

### 1.2 Main image upload — `AdminDashboardView.swift:619–640`

```swift
let ref = Storage.storage().reference()
    .child("\(section.collectionName)/images/\(UUID().uuidString).jpg")   // :620-621
ref.putData(data, metadata: nil) { _, error in                            // :629
    if let error = error {
        print("❌ Image upload error:", error.localizedDescription)        // :631
        completion(nil)                                                    // :632
```

- Path: `{news|videos|shopItems}/images/{uuid}.jpg`
- Bucket: **default**
- `metadata: nil` — **no content type is set**, so objects would be stored as
  `application/octet-stream`.

### 1.3 Extra images upload — `AdminDashboardView.swift:643–684`

Same path pattern and bucket. Uses `DispatchGroup`. Also `metadata: nil` (`:665`).

### 1.4 Video upload — `AdminDashboardView.swift:687–706`

```swift
let storage = Storage.storage(url: "gs://bnei-sakhnin.firebasestorage.app")   // :688
let ref = storage.reference()
    .child("\(section.collectionName)/videos/\(UUID().uuidString).mp4")       // :690
ref.putFile(from: videoURL, metadata: metadata)                               // :695
```

- Path: `{collection}/videos/{uuid}.mp4`
- Bucket: **hardcoded** `gs://bnei-sakhnin.firebasestorage.app`
- Sets `contentType = "video/mp4"` (`:693`) — the only admin path that does.
- **No file-size limit.** `putFile` streams whatever the picker returns.

### 1.5 Image delete — `AdminDashboardView.swift:333–353`

```swift
if imageURL.contains("firebasestorage.app") {          // :343
    let imageRef = storage.reference(forURL: imageURL)
    imageRef.delete { ... }
} else {
    print("⚠️ Skipped deleting image from old bucket:", imageURL)   // :351
}
```

**This is the most informative line in the whole area** — see §4.2.

---

## 2. Target project and bucket

| Property          | Value                                       | Source                                        |
| ----------------- | ------------------------------------------- | --------------------------------------------- |
| Firebase project  | **`bnei-sakhnin`**                          | `GoogleService-Info.plist` → `PROJECT_ID`     |
| Project number    | `692084603667`                              | `GCM_SENDER_ID`                               |
| Configured bucket | **`bnei-sakhnin.firebasestorage.app`**      | `GoogleService-Info.plist` → `STORAGE_BUCKET` |
| iOS app ID        | `1:692084603667:ios:0e72e31c735e08089738e6` | `GOOGLE_APP_ID`                               |
| Bundle ID         | `com.BneiSakhninApp`                        | `GoogleService-Info.plist`                    |

Four of the five call sites use `Storage.storage()`, which resolves the bucket from
`STORAGE_BUCKET`. The video path (§1.4) hardcodes the same value — redundant, and a maintenance
hazard, because the two would diverge if the project were ever repointed.

`bnei-sakhnin.firebasestorage.app` is the **post-October-2024 default bucket naming**. The older
convention is `PROJECT_ID.appspot.com`.

### 2.1 Bucket probe — inconclusive on its own

| Bucket                             | Unauthenticated REST probe |
| ---------------------------------- | -------------------------- |
| `bnei-sakhnin.firebasestorage.app` | `403 Permission denied`    |
| `bnei-sakhnin.appspot.com`         | `404 Not Found`            |

**These results cannot distinguish "bucket exists but denies anonymous listing" from "bucket does
not exist".** Unauthenticated listing is refused in both cases. **The Firebase Console is the
authoritative signal, and it reports Storage as not enabled.** The probe is recorded only so
nobody repeats it and misreads the 403 as proof of existence.

---

## 3. Reachability of the code paths

All four upload paths are **compiled into the shipping binary and reachable at runtime.** None is
behind a feature flag, build condition, or dead-code branch.

| Path                | Gate                    | Who can reach it                     |
| ------------------- | ----------------------- | ------------------------------------ |
| Avatar (§1.1)       | **None beyond sign-in** | **Any authenticated user**           |
| Main image (§1.2)   | Admin dashboard         | Users who reach `AdminDashboardView` |
| Extra images (§1.3) | Admin dashboard         | Same                                 |
| Video (§1.4)        | Admin dashboard         | Same                                 |
| Delete (§1.5)       | Admin dashboard         | Same                                 |

**The avatar path is the significant one.** It is not admin-gated: `PhotosPicker`
(`ProfileDetails.swift:108`) sits in the main profile screen, and selecting a photo fires the
upload automatically via `.onChange` — no confirmation step. Every signed-in supporter can reach
it, and it is the single most likely Storage call the app has ever made.

The four admin paths are reachable only if the user reaches the admin dashboard, which per
`CURRENT_STATE_AUDIT.md` §9.11 requires the `admin` custom claim — **and nothing in this
repository sets that claim.** If no account holds it, the admin upload paths have never been
reachable in production at all.

---

## 4. Are they used in production?

### 4.1 Assessment

**Almost certainly not successfully — no upload can ever have succeeded if Storage has never
been enabled.** The console showing "Get started" indicates the bucket was never provisioned.

So the expected production reality is:

- Every avatar upload attempted by any user has **failed**.
- Every admin content item created has been saved with **empty** `imageURL` / `videoURL`
  (mechanism in §5.2).
- No object has ever been stored.

### 4.2 The contradicting signal, and how to read it

`AdminDashboardView.swift:343` branches on whether an image URL contains `firebasestorage.app`,
with an explicit else branch printing **"Skipped deleting image from old bucket"**.

Someone wrote that defensively because they believed images existed in a _different, earlier_
bucket. Three readings:

1. **A different Firebase project** was used earlier in development, with Storage enabled there,
   and `GoogleService-Info.plist` was later swapped. Most likely.
2. **Speculative defensive code** written in anticipation of a migration that never happened.
3. Storage was briefly enabled on this project and later removed — least likely; the console
   would not typically revert to "Get started".

**This does not change the conclusion for the current project**, but it means there may be
orphaned objects in an unrelated bucket, and possibly Firestore documents holding URLs pointing
at it. Worth establishing before any migration.

### 4.3 How to verify — two checks, ~5 minutes

**Check A — did any upload ever succeed?** In the Firestore console, inspect `news`, `videos`,
and `shopItems`:

- All documents have `imageURL: ""` and `videoURL: ""` → **confirms no upload ever succeeded.**
- Any document has a non-empty URL → note its host. If it is _not_
  `bnei-sakhnin.firebasestorage.app`, that identifies the "old bucket" from §4.2.

**Check B — did any avatar ever upload?** Inspect `users` documents for a `photoURL` field.
Present and non-empty → an upload succeeded at some point, and §4.1 needs revisiting.

---

## 5. What happens when an upload is attempted

### 5.1 At the network layer

The Firebase SDK issues an upload request to `firebasestorage.googleapis.com` for the configured
bucket. With no bucket provisioned it receives an error and surfaces a `StorageError`. The
precise code — `bucketNotFound` (-13010), `unauthorized` (-13021), or `unknown` (-13000) —
**cannot be determined without running the app against the live project**, and is not worth
guessing. What matters is that it fails, and how each call site handles that.

### 5.2 At the application layer — this is the real finding

The four upload paths handle failure in **two materially different ways.**

**Avatar (§1.1) — degrades correctly.**

The `catch` at `ProfileDetails.swift:310–312` sets `errorMessage`, which is rendered in the UI.
The Firestore write at `:307` is _inside_ the `do` block, after the upload, so a failed upload
writes nothing. **The user sees an error and no data is corrupted.** This is the only Storage
call site in the app with correct failure handling.

**Admin uploads (§1.2–1.4) — fail silently AND corrupt content.**

Each logs with `print()` and calls `completion(nil)`. The consequence is at
`AdminDashboardView.swift:563–575`:

```swift
uploadMainImageIfNeeded { mainURL in
    uploadVideoIfNeeded { videoURL in
        uploadExtraImagesIfNeeded { extraURLs in
            var data: [String: Any] = [
                "title": title,
                "imageURL": mainURL ?? "",      // :571  ← nil becomes ""
                "images": extraURLs,            // :572  ← failures silently omitted
                "videoURL": videoURL ?? "",     // :573  ← nil becomes ""
                ...
            ]
            ref = db.collection(section.collectionName).addDocument(data: data) { error in
                ...
                items.insert(newItem, at: 0)    // :607  ← added to the list
                dismiss()                        // :610  ← sheet closes as if successful
```

**A failed upload does not abort the save.** `nil` is coalesced to `""`, the Firestore document
is created regardless, the item is inserted into the admin's list, and the sheet dismisses — the
complete visual signature of success. The only trace of failure is a `print()` to a console no
one is watching.

So every article, video, and shop item created while Storage is unavailable is **published to
supporters with no image and no video**, and the admin has no indication anything went wrong.

`uploadExtraImages` (§1.3) is worse in one respect: on a per-image failure it calls
`group.leave()` and returns (`:668–669`), so the completion fires with **fewer URLs than images
selected**, with no count check anywhere.

### 5.3 Severity — and remediation

| Path         | Failure visible?       | Corrupted data?                 | Severity | Status               |
| ------------ | ---------------------- | ------------------------------- | -------- | -------------------- |
| Avatar       | **Yes** — inline error | No                              | Low      | Already correct      |
| Main image   | ~~No~~ **Yes**         | ~~Empty `imageURL`~~ **No**     | ~~High~~ | **Fixed 2026-07-27** |
| Extra images | ~~No~~ **Yes**         | ~~Silently short array~~ **No** | ~~High~~ | **Fixed 2026-07-27** |
| Video        | ~~No~~ **Yes**         | ~~Empty `videoURL`~~ **No**     | ~~High~~ | **Fixed 2026-07-27** |

### 5.4 The fix applied

Fixed independently of the Storage decision, because publishing content with silently missing
media is a defect regardless of where media eventually lives.

The root cause was type-level: `String?` conflated **"the operator selected no media"** with
**"the upload failed"**. Both arrived as `nil` and both were written as `""`. Replaced with an
explicit outcome type (`AdminDashboardView.swift`):

```swift
private enum MediaUploadOutcome {
    case notProvided      // operator selected nothing — saving is correct
    case uploaded(String) // succeeded
    case failed           // upload failed — saving is NOT correct
}
```

Behaviour now:

- A failed main-image or video upload **aborts the save**. No Firestore document is created,
  and the operator sees an alert explaining what happened.
- Extra images are **count-checked** (`extraURLs.count != extraImages.count`), because
  `uploadExtraImages` drops individual failures silently. A partial upload aborts the save and
  reports how many failed.
- A Firestore write error now surfaces an alert instead of returning silently and leaving the
  sheet open with no explanation.
- `notProvided` still saves normally — an item with no media remains valid.

Verified: `** BUILD SUCCEEDED **`. There is only one create path and no edit flow, so no other
write path carries the same defect.

**This does not make Storage usable** — uploads still fail while Storage is disabled. It means
the failure is now honest: the operator is told, and no broken content reaches supporters.

This is a concrete instance of `CURRENT_STATE_AUDIT.md` §5.3 (`print()`-only error handling) and
directly motivates the mandatory error/empty/retry states in `ARCHITECTURE.md` §4.2.

---

## 6. Recommendation: migrate — do not enable Firebase Storage

**Do not enable Cloud Storage on `bnei-sakhnin`.** Migrate media to the S3-compatible object
storage in the target architecture (`ARCHITECTURE.md` §6.3).

### 6.1 Why not enable it

1. **There is nothing to preserve.** Enabling Storage normally serves continuity with existing
   objects. If §4.3 Check A confirms no upload ever succeeded, there is no such continuity — the
   feature has never worked. Enabling it now would newly expose a service that has never been
   used, on a project whose rules would be brand new and untested against real traffic.
2. **It contradicts ADR-004.** Firebase is being deliberately narrowed to FCM and Crashlytics.
   Enabling Storage widens the surface we are trying to retire, and every object written becomes
   a future migration liability.
3. **The current client code is not safe to enable Storage for.** Turning it on makes four
   upload paths live that have `metadata: nil` (no content type), no size limits, no MIME
   verification, and no malware scanning. The avatar path is reachable by **any signed-in
   user** — enabling Storage would hand every supporter an unvalidated, unbounded file-upload
   endpoint. Rules can cap size and declared content type, but cannot inspect file contents.
4. **The legacy app is being retired anyway** (ADR-001). Investment here has a short life.
5. **The architecture already specifies the replacement**: pre-signed direct-to-storage uploads,
   magic-byte MIME verification, size caps, malware scanning in a worker, and an
   `is_public` / `status` gate so nothing is servable before it is `ready`
   (`DATABASE_ERD.md` §4). All of that is absent from Firebase Storage as used here.

### 6.2 What to do instead

| Horizon     | Action                                                                                                                                                            |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Now**     | Keep Storage disabled. Keep `firebase/storage.rules` undeployable (§7).                                                                                           |
| **Now**     | Run §4.3 Checks A and B to establish whether any object or URL exists anywhere.                                                                                   |
| **Now**     | Decide whether admins need working media before Phase 2 — see §6.3.                                                                                               |
| **Phase 2** | Build the media module: object storage, pre-signed uploads, processing worker, CDN, moderation. This is already a Phase 2 deliverable.                            |
| **Phase 2** | If §4.3 finds an "old bucket" with real objects, add a one-off migration script into the new storage. Record source URLs, per `EXISTING_WEBSITE_RELATIONSHIP.md`. |

### 6.3 The gap this leaves, stated plainly

Until Phase 2 ships, **the club cannot attach images or video to content through the app.** If
that is not acceptable — for example if the content team needs to publish with images in the
interim — there are two options, and the choice belongs to the club:

- **Interim option A (recommended): host media externally**, paste URLs into the admin
  dashboard. Requires a small change to accept a URL instead of a picker. No new infrastructure,
  nothing to migrate later.
- **Interim option B: enable Firebase Storage deliberately**, as a temporary measure. If chosen,
  it must be accompanied by: deploying `firebase/storage.rules` _after_ diffing, adding size
  limits and content types at every call site, fixing the silent-failure corruption in §5.2, and
  an explicit ADR recording it as temporary with a migration commitment.

**Regardless of which is chosen, §5.2 should be fixed** — an admin creating content and being
shown success when the media silently vanished is a defect independent of where media is stored.

---

## 7. Deployment block — what has been applied

Per instruction, Storage deployment is blocked by construction, not by convention:

1. **`firebase.json` no longer declares a `storage` target.** `firebase deploy` cannot deploy
   Storage rules for this project even if run with `--only storage`; it will report no such
   target.
2. **`firebase/storage.rules` renamed to `firebase/storage.rules.BLOCKED`** so it cannot be
   picked up by a glob or a future config edit, with the reason recorded in its header.
3. **CI check added** (`.github/workflows/security.yml`) that fails the build if `firebase.json`
   reacquires a `storage` key, or if `storage.rules` reappears as an active filename, while this
   block is in force.

To lift the block: resolve §6.3, record the decision as an ADR, restore the filename and the
`firebase.json` target, remove the CI guard, and diff against production rules before deploying.

---

## 8. Open questions

| #   | Question                                                                          | Owner | Blocks                |
| --- | --------------------------------------------------------------------------------- | ----- | --------------------- |
| S1  | §4.3 Check A — do any `news`/`videos`/`shopItems` docs have non-empty media URLs? | Dev   | Confirms §4.1         |
| S2  | §4.3 Check B — do any `users` docs have a non-empty `photoURL`?                   | Dev   | Confirms §4.1         |
| S3  | If URLs exist, which bucket/project do they point at? Is it still accessible?     | Dev   | Migration scope       |
| S4  | Does the content team need working media uploads before Phase 2? (§6.3)           | Club  | Interim option A vs B |
| S5  | Was an earlier Firebase project used? If so, which, and who controls it?          | Dev   | §4.2                  |

---

_Storage remains blocked until S1–S4 are answered and an ADR records the decision._
