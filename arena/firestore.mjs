// Cloud Firestore room store with optimistic revision locking.
// Mirrors the arena/storage.js contract (get, insert, change, expire, close)
// so online rooms survive Cloud Run cold starts and overnight 200-round matches.
import { Firestore } from '@google-cloud/firestore';

export function openFirestoreStore({ projectId, databaseId } = {}) {
  const db = new Firestore({
    ...(projectId ? { projectId } : {}),
    databaseId,
    ignoreUndefinedProperties: true
  });
  const rooms = db.collection('rooms');
  let lastExpire = 0;

  return {
    async expire(now) {
      if (now - lastExpire < 10 * 60 * 1000) return false;
      lastExpire = now;
      const snap = await rooms.where('expires', '<=', now).limit(50).get();
      if (snap.empty) return false;
      const batch = db.batch();
      for (const doc of snap.docs) batch.delete(doc.ref);
      await batch.commit();
      return true;
    },
    async get(code) {
      const snap = await rooms.doc(code).get();
      if (!snap.exists) return null;
      const body = snap.get('body');
      return typeof body === 'string' ? JSON.parse(body) : null;
    },
    async insert(room) {
      try {
        await rooms.doc(room.code).create({
          rev: room.revision,
          expires: room.expires,
          body: JSON.stringify(room)
        });
        return true;
      } catch (err) {
        if (err?.code === 6 || err?.code === 'already-exists') return false;
        throw err;
      }
    },
    async change(room, expectedRevision) {
      const ref = rooms.doc(room.code);
      return db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        if (!snap.exists || snap.get('rev') !== expectedRevision) return false;
        if (room.closed) {
          tx.delete(ref);
        } else {
          tx.update(ref, {
            rev: room.revision,
            expires: room.expires,
            body: JSON.stringify(room)
          });
        }
        return true;
      });
    },
    close() {
      return db.terminate().catch(() => {});
    }
  };
}
