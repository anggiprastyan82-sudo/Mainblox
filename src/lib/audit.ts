import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import type { AdminRole } from '../types';

export async function logAdminAction(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: AdminRole;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'activity_logs'), {
      actorUid: params.actorUid.slice(0, 128),
      actorEmail: params.actorEmail.slice(0, 160),
      actorRole: params.actorRole,
      action: params.action.slice(0, 120),
      entityType: params.entityType.slice(0, 60),
      entityId: params.entityId.slice(0, 128),
      details: params.details.slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Gagal menulis activity log:', err);
  }
}
