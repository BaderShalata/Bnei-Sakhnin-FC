import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  updateDoc,
  collection,
  getDocs,
} from 'firebase/firestore';

const here = dirname(fileURLToPath(import.meta.url));

const ADMIN_EMAIL = 'admin@example.test';
const USER_EMAIL = 'fan@example.test';
const ATTACKER_EMAIL = 'attacker@example.test';

let testEnv;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'sakhnin-rules-test',
    firestore: {
      rules: readFileSync(join(here, 'firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      // 8085, not the Firestore default 8080, which is commonly occupied by other
      // local services. Must match firebase.json.
      port: 8085,
    },
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'adminEmails', ADMIN_EMAIL), { createdAt: new Date() });
    await setDoc(doc(db, 'news', 'article-1'), { title: 'Matchday report' });
    await setDoc(doc(db, 'videos', 'video-1'), { title: 'Highlights' });
    await setDoc(doc(db, 'shopItems', 'item-1'), { title: 'Home shirt', price: 199 });
    await setDoc(doc(db, 'users', 'user-1'), { displayName: 'Fan', role: 'fan', points: 0 });
  });
});

const anon = () => testEnv.unauthenticatedContext().firestore();

// A normal signed-in supporter: no admin claim.
const asUser = (uid, email) =>
  testEnv.authenticatedContext(uid, { email, email_verified: true }).firestore();

// An administrator: holds the `admin` custom claim, which only the Admin SDK can set.
const asAdmin = (uid = 'admin-uid', email = ADMIN_EMAIL) =>
  testEnv.authenticatedContext(uid, { email, email_verified: true, admin: true }).firestore();

// ---------------------------------------------------------------------------
// adminEmails — the authorisation boundary.
//
// Production gates this collection on the `admin` custom claim. These tests pin that
// behaviour so a future edit cannot silently weaken it back to a document lookup.
// ---------------------------------------------------------------------------
describe('adminEmails — privilege escalation', () => {
  it('denies an anonymous client writing itself into adminEmails', async () => {
    await assertFails(
      setDoc(doc(anon(), 'adminEmails', ATTACKER_EMAIL), { createdAt: new Date() }),
    );
  });

  it('denies a signed-in non-admin granting themselves admin', async () => {
    const db = asUser('attacker-uid', ATTACKER_EMAIL);
    await assertFails(
      setDoc(doc(db, 'adminEmails', ATTACKER_EMAIL), { createdAt: new Date() }),
    );
  });

  it('denies the legacy cold-start bootstrap: anonymous listing of adminEmails', async () => {
    // ensureDefaultAdmin() did exactly this before writing. Both halves were always
    // denied in production — the bootstrap failed silently on every launch.
    await assertFails(getDocs(collection(anon(), 'adminEmails')));
  });

  it('denies a non-admin READING the admin roster (no enumeration)', async () => {
    const db = asUser('user-1', USER_EMAIL);
    await assertFails(getDoc(doc(db, 'adminEmails', ADMIN_EMAIL)));
  });

  it('denies a non-admin deleting an existing admin', async () => {
    const db = asUser('attacker-uid', ATTACKER_EMAIL);
    await assertFails(deleteDoc(doc(db, 'adminEmails', ADMIN_EMAIL)));
  });

  it('allows an admin (custom claim) to read the roster', async () => {
    await assertSucceeds(getDoc(doc(asAdmin(), 'adminEmails', ADMIN_EMAIL)));
  });

  it('allows an admin to add another admin email', async () => {
    // Supports AdminDashboardView.swift:127. Note this does NOT grant the custom
    // claim — see the CHANGELOG operational note.
    await assertSucceeds(
      setDoc(doc(asAdmin(), 'adminEmails', 'new.admin@example.test'), {
        createdAt: new Date(),
      }),
    );
  });

  it('rejects unexpected fields on an adminEmails document', async () => {
    await assertFails(
      setDoc(doc(asAdmin(), 'adminEmails', 'x@example.test'), {
        createdAt: new Date(),
        role: 'superuser',
      }),
    );
  });

  it('presence in adminEmails alone does not confer admin rights', async () => {
    // The seeded ADMIN_EMAIL document exists, but this context lacks the claim.
    const db = asUser('no-claim-uid', ADMIN_EMAIL);
    await assertFails(getDoc(doc(db, 'adminEmails', ADMIN_EMAIL)));
    await assertFails(setDoc(doc(db, 'news', 'injected'), { title: 'spam' }));
  });
});

// ---------------------------------------------------------------------------
describe('users', () => {
  it('allows a user to read their own document', async () => {
    await assertSucceeds(getDoc(doc(asUser('user-1', USER_EMAIL), 'users', 'user-1')));
  });

  it("denies reading another user's document", async () => {
    await assertFails(getDoc(doc(asUser('user-2', ATTACKER_EMAIL), 'users', 'user-1')));
  });

  it('denies anonymous read of any user document', async () => {
    await assertFails(getDoc(doc(anon(), 'users', 'user-1')));
  });

  it('allows a user to update their own display name', async () => {
    const db = asUser('user-1', USER_EMAIL);
    await assertSucceeds(updateDoc(doc(db, 'users', 'user-1'), { displayName: 'New Name' }));
  });

  // These four are hardening beyond what production enforced.
  it('denies a user escalating their own role field', async () => {
    const db = asUser('user-1', USER_EMAIL);
    await assertFails(updateDoc(doc(db, 'users', 'user-1'), { role: 'admin' }));
  });

  it('denies a user setting isAdmin on themselves', async () => {
    const db = asUser('user-1', USER_EMAIL);
    await assertFails(updateDoc(doc(db, 'users', 'user-1'), { isAdmin: true }));
  });

  it('denies a user awarding themselves loyalty points', async () => {
    const db = asUser('user-1', USER_EMAIL);
    await assertFails(updateDoc(doc(db, 'users', 'user-1'), { points: 999999 }));
  });

  it('allows an admin to read a user document', async () => {
    await assertSucceeds(getDoc(doc(asAdmin(), 'users', 'user-1')));
  });

  it('allows a user to write their own bag', async () => {
    const db = asUser('user-1', USER_EMAIL);
    await assertSucceeds(
      setDoc(doc(db, 'users/user-1/bag', 'bag-1'), { itemId: 'item-1', quantity: 1 }),
    );
  });

  it("denies writing to another user's bag", async () => {
    const db = asUser('user-2', ATTACKER_EMAIL);
    await assertFails(
      setDoc(doc(db, 'users/user-1/bag', 'bag-1'), { itemId: 'item-1', quantity: 1 }),
    );
  });
});

// ---------------------------------------------------------------------------
describe('public content', () => {
  for (const [collectionName, docId] of [
    ['news', 'article-1'],
    ['videos', 'video-1'],
    ['shopItems', 'item-1'],
  ]) {
    it(`allows anonymous read of ${collectionName}`, async () => {
      await assertSucceeds(getDoc(doc(anon(), collectionName, docId)));
    });

    it(`denies anonymous write to ${collectionName}`, async () => {
      await assertFails(setDoc(doc(anon(), collectionName, 'injected'), { title: 'spam' }));
    });

    it(`denies non-admin write to ${collectionName}`, async () => {
      const db = asUser('user-1', USER_EMAIL);
      await assertFails(setDoc(doc(db, collectionName, 'injected'), { title: 'spam' }));
    });

    it(`allows admin write to ${collectionName}`, async () => {
      await assertSucceeds(
        setDoc(doc(asAdmin(), collectionName, 'new-doc'), { title: 'Legit' }),
      );
    });
  }
});

// ---------------------------------------------------------------------------
describe('deny by default', () => {
  it('denies reads from an unlisted collection', async () => {
    await assertFails(getDoc(doc(asUser('user-1', USER_EMAIL), 'secretStuff', 'x')));
  });

  it('denies writes to an unlisted collection, even for an admin', async () => {
    await assertFails(setDoc(doc(asAdmin(), 'secretStuff', 'x'), { a: 1 }));
  });
});
