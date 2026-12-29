import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import type { Timestamp } from 'firebase/firestore';
import { storage } from './firebase';
import { compressImageToDataUrl } from './format';

export const CS_MASCOT_URL = '/assets/aistudio/84a5661f-4046-48e0-9e5a-28c24094e6cc_a47e9dfd.webp';
export const CHAT_SESSION_STORAGE_KEY = 'mainblox_cs_session_v1';
export const MAX_CHAT_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_CHAT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const SESSION_ID_REGEX = /^[a-f0-9]{64}$/;

export function isValidChatSessionIdClient(id: string | null | undefined): id is string {
  return typeof id === 'string' && SESSION_ID_REGEX.test(id);
}

export function generateChatSessionId(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function getStoredChatSessionId(): string | null {
  try {
    const val = window.localStorage.getItem(CHAT_SESSION_STORAGE_KEY);
    return isValidChatSessionIdClient(val) ? val : null;
  } catch {
    return null;
  }
}

export function saveChatSessionId(sessionId: string): void {
  try {
    if (isValidChatSessionIdClient(sessionId)) {
      window.localStorage.setItem(CHAT_SESSION_STORAGE_KEY, sessionId);
    }
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function clearStoredChatSessionId(): void {
  try {
    window.localStorage.removeItem(CHAT_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function validateChatImageFile(file: File): string | null {
  if (!ALLOWED_CHAT_IMAGE_TYPES.includes(file.type)) {
    return 'Format gambar harus JPG, PNG, atau WebP.';
  }
  if (file.size > MAX_CHAT_IMAGE_BYTES) {
    return 'Ukuran gambar maksimal 5MB.';
  }
  return null;
}

/**
 * Uploads chat image to Firebase Storage when available.
 * Falls back cleanly to compressed JPEG data URL (under Firestore 1MB limit)
 * if the Storage bucket is not yet active or rejects due to environment config.
 */
export async function uploadChatImage(file: File, sessionId: string): Promise<string> {
  const validationError = validateChatImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  // Try Firebase Storage first
  try {
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const storageRef = ref(storage, `chat_images/${sessionId}/${fileName}`);
    const snap = await uploadBytes(storageRef, file, {
      contentType: file.type,
    });
    const url = await getDownloadURL(snap.ref);
    if (url.startsWith('https://')) {
      return url;
    }
  } catch (storageErr) {
    console.warn('Firebase Storage tidak tersedia untuk chat, memakai kompresi lokal aman:', storageErr);
  }

  // Safe compressed fallback so image sharing stays reliable even without active Storage bucket
  const { dataUrl } = await compressImageToDataUrl(file, 800, 0.72);
  if (dataUrl.length > 580000) {
    const tighter = await compressImageToDataUrl(file, 640, 0.56);
    if (tighter.dataUrl.length > 580000) {
      throw new Error('Gambar terlalu besar setelah kompresi. Coba screenshot yang lebih kecil.');
    }
    return tighter.dataUrl;
  }
  return dataUrl;
}

export function formatChatTime(value: Timestamp | Date | null | undefined): string {
  if (!value) return 'Baru saja';
  const d = value instanceof Date ? value : typeof value.toDate === 'function' ? value.toDate() : null;
  if (!d || Number.isNaN(d.getTime())) return 'Baru saja';
  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();

  const time = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(d);

  if (isToday) return time;
  const date = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(d);
  return `${date} ${time}`;
}

export function truncateMessagePreview(message: string, hasImage: boolean): string {
  const clean = message.trim();
  if (clean) return clean.slice(0, 190);
  if (hasImage) return '[Mengirim gambar]';
  return 'Pesan baru';
}
