"use client";

/**
 * IndexedDB-backed chat history store.
 *
 * Why not localStorage? Chat messages add up fast (each turn = ~500 bytes,
 * 100 turns ~= 50KB which is fine, but 500 turns × multiple threads pushes
 * past the 5MB localStorage quota). IndexedDB allows ~50% of free disk
 * space — effectively unlimited for our use case.
 *
 * No external library — we use the native IndexedDB API wrapped in tiny
 * Promise helpers.
 */

const DB_NAME = "nibble-ai";
const DB_VERSION = 1;
const THREADS_STORE = "threads";
const MESSAGES_STORE = "messages";

export interface ChatThread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface MessageAttachment {
  type: "image" | "video";
  /** compressed data URL */
  dataUrl: string;
  /** bytes after compression */
  sizeBytes: number;
  /** original filename or label */
  name?: string;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  role: "user" | "assistant";
  content: string;
  /** image / video attached to the message (user side) */
  attachment?: MessageAttachment;
  createdAt: number;
}

function isClient() {
  return typeof window !== "undefined" && "indexedDB" in window;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!isClient()) return Promise.reject(new Error("no indexeddb"));
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(THREADS_STORE)) {
        const threads = db.createObjectStore(THREADS_STORE, { keyPath: "id" });
        threads.createIndex("updatedAt", "updatedAt");
      }
      if (!db.objectStoreNames.contains(MESSAGES_STORE)) {
        const messages = db.createObjectStore(MESSAGES_STORE, {
          keyPath: "id",
        });
        messages.createIndex("threadId", "threadId");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx<T>(
  storeNames: string | string[],
  mode: IDBTransactionMode,
  fn: (tx: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(storeNames, mode);
        let result: T | undefined;
        Promise.resolve(fn(t))
          .then((r) => {
            result = r;
          })
          .catch(reject);
        t.oncomplete = () => resolve(result as T);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      }),
  );
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function genId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// ===== Threads =====

export async function createThread(title = "New chat"): Promise<ChatThread> {
  const thread: ChatThread = {
    id: genId(),
    title,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  await tx(THREADS_STORE, "readwrite", (t) =>
    req(t.objectStore(THREADS_STORE).add(thread)),
  );
  notify();
  return thread;
}

export async function listThreads(): Promise<ChatThread[]> {
  if (!isClient()) return [];
  try {
    const all = await tx<ChatThread[]>(THREADS_STORE, "readonly", (t) =>
      req(t.objectStore(THREADS_STORE).getAll()),
    );
    return all.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function renameThread(id: string, title: string): Promise<void> {
  await tx(THREADS_STORE, "readwrite", async (t) => {
    const store = t.objectStore(THREADS_STORE);
    const existing = await req(store.get(id));
    if (!existing) return;
    existing.title = title;
    existing.updatedAt = Date.now();
    await req(store.put(existing));
  });
  notify();
}

export async function deleteThread(id: string): Promise<void> {
  await tx([THREADS_STORE, MESSAGES_STORE], "readwrite", async (t) => {
    await req(t.objectStore(THREADS_STORE).delete(id));
    // Delete all messages with this threadId
    const idx = t.objectStore(MESSAGES_STORE).index("threadId");
    const range = IDBKeyRange.only(id);
    const cursorReq = idx.openCursor(range);
    await new Promise<void>((resolve, reject) => {
      cursorReq.onsuccess = () => {
        const c = cursorReq.result;
        if (c) {
          c.delete();
          c.continue();
        } else {
          resolve();
        }
      };
      cursorReq.onerror = () => reject(cursorReq.error);
    });
  });
  notify();
}

// ===== Messages =====

export async function appendMessage(
  threadId: string,
  role: "user" | "assistant",
  content: string,
  attachment?: MessageAttachment,
): Promise<ChatMessage> {
  const msg: ChatMessage = {
    id: genId(),
    threadId,
    role,
    content,
    attachment,
    createdAt: Date.now(),
  };
  await tx([THREADS_STORE, MESSAGES_STORE], "readwrite", async (t) => {
    await req(t.objectStore(MESSAGES_STORE).add(msg));
    // Bump thread updatedAt
    const threadStore = t.objectStore(THREADS_STORE);
    const thread = await req(threadStore.get(threadId));
    if (thread) {
      thread.updatedAt = Date.now();
      // Auto-title from first user message
      if (
        role === "user" &&
        (thread.title === "New chat" || !thread.title)
      ) {
        thread.title = content.slice(0, 60);
      }
      await req(threadStore.put(thread));
    }
  });
  notify();
  return msg;
}

export async function getThreadMessages(
  threadId: string,
): Promise<ChatMessage[]> {
  if (!isClient()) return [];
  try {
    const all = await tx<ChatMessage[]>(MESSAGES_STORE, "readonly", (t) => {
      const idx = t.objectStore(MESSAGES_STORE).index("threadId");
      return req(idx.getAll(IDBKeyRange.only(threadId)));
    });
    return all.sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

/**
 * Return the most recent user-authored message across ALL threads,
 * within the optional time window. Used by surfaces outside the chat
 * page (e.g. the fetus card) to reference what mom recently asked.
 *
 * @param windowMs lookback in milliseconds; default 48 hours
 */
export async function getRecentUserMessage(
  windowMs = 48 * 60 * 60 * 1000,
): Promise<ChatMessage | null> {
  if (!isClient()) return null;
  try {
    const cutoff = Date.now() - windowMs;
    const all = await tx<ChatMessage[]>(MESSAGES_STORE, "readonly", (t) => {
      return req(t.objectStore(MESSAGES_STORE).getAll());
    });
    // Newest first; only user messages; only inside the window
    const filtered = all
      .filter((m) => m.role === "user" && m.createdAt >= cutoff)
      .sort((a, b) => b.createdAt - a.createdAt);
    return filtered[0] ?? null;
  } catch {
    return null;
  }
}

// ===== Pub-sub for live updates =====

function notify() {
  if (!isClient()) return;
  window.dispatchEvent(new CustomEvent("nibble:ai-chat-changed"));
}

export function onChatChange(cb: () => void): () => void {
  if (!isClient()) return () => {};
  const handler = () => cb();
  window.addEventListener("nibble:ai-chat-changed", handler);
  return () => window.removeEventListener("nibble:ai-chat-changed", handler);
}
