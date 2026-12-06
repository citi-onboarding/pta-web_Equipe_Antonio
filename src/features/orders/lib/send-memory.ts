import { z } from "zod";

// A send this tab started, or that the server said was already running, is
// remembered in the tab until a read says how it ended or its follow-up time
// runs out, so leaving or reloading the order cannot offer the send again too
// early. The tab storage keeps only the order id, the user who sent it and
// when: never customer data, the order or a server answer. What the page saw
// of the order (its status before the send, whether a read showed it
// `SENDING`) stays in the page memory and goes with a reload. Each entry is
// ignored for any other user, and the whole memory goes when the session ends
// or another user signs in.

const storageKey = "distrilux-order-sends";

/** How long a send is followed without news from the server. */
export const sendFollowUpMs = 125_000;

const storedSendSchema = z
  .object({
    userId: z.string().min(1),
    /** When the follow-up started: the activation, or the answer that the order was already being sent. */
    since: z.number(),
  })
  .strict();

const memorySchema = z.record(z.string(), storedSendSchema);

type StoredSend = z.infer<typeof storedSendSchema>;
type Memory = z.infer<typeof memorySchema>;

/** The order as it was when the send was activated in this page. */
export type SendBefore = { status: string; history: number; refusals: number };

/** What this page saw of a send. Kept in memory only: a reload loses it. */
export type SendNotes = {
  /** Unknown after a reload: then only the time is known. */
  before?: SendBefore;
  /** Whether a read showed the order `SENDING` since the follow-up started. */
  sawSending: boolean;
  /** Whether the server answered that the order was already being sent. */
  answered: boolean;
};

export type RememberedSend = StoredSend & { notes: SendNotes };

/** The memory as React reads it: stable while nothing changes. */
export type SendMemorySnapshot = { raw: string | null; version: number };

const noNotes: SendNotes = { sawSending: false, answered: false };

// Used only when the browser blocks storage for the site.
let unstored: string | null = null;
// What each page saw, by its query cache: a reload starts a new cache, so the
// notes go with the page. A note counts only for the send started at its time.
const pages = new WeakMap<object, Map<string, SendNotes & { since: number }>>();
let notesVersion = 0;
let snapshot: SendMemorySnapshot = { raw: null, version: -1 };
const listeners = new Set<() => void>();

function readRaw(): string | null {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return unstored;
  }
}

export function sendMemorySnapshot(): SendMemorySnapshot {
  const raw = readRaw();
  if (snapshot.raw !== raw || snapshot.version !== notesVersion)
    snapshot = { raw, version: notesVersion };
  return snapshot;
}

export function subscribeToSendMemory(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function parse(raw: string | null): Memory {
  if (!raw) return {};
  try {
    const memory = memorySchema.safeParse(JSON.parse(raw));
    return memory.success ? memory.data : {};
  } catch {
    return {};
  }
}

/** Stores the memory and tells the subscribers, if it or the notes changed. */
function write(memory: Memory, notesChanged = false) {
  const raw = Object.keys(memory).length > 0 ? JSON.stringify(memory) : null;
  if (raw === readRaw() && !notesChanged) return;
  if (notesChanged) notesVersion += 1;
  try {
    if (raw === null) sessionStorage.removeItem(storageKey);
    else sessionStorage.setItem(storageKey, raw);
  } catch {
    unstored = raw;
  }
  for (const listener of listeners) listener();
}

function notesOf(page: object) {
  let notes = pages.get(page);
  if (!notes) {
    notes = new Map();
    pages.set(page, notes);
  }
  return notes;
}

function seenBy(page: object, orderId: string, since: number): SendNotes {
  const note = pages.get(page)?.get(orderId);
  if (note?.since !== since) return noNotes;
  return {
    before: note.before,
    sawSending: note.sawSending,
    answered: note.answered,
  };
}

/**
 * The send this user left for the order in a snapshot, if any, with what the
 * page (its query cache) saw of it.
 */
export function rememberedSend(
  { raw }: SendMemorySnapshot,
  page: object,
  orderId: string,
  userId: string,
): RememberedSend | null {
  const send = parse(raw)[orderId];
  if (!send || userId === "" || send.userId !== userId) return null;
  return { ...send, notes: seenBy(page, orderId, send.since) };
}

/**
 * Remembers a send activated now, dropping the ones whose follow-up time is
 * over, and returns when it started.
 */
export function rememberSend(
  page: object,
  orderId: string,
  userId: string,
  before: SendBefore,
  since = Date.now(),
): number {
  if (!userId) return since;
  const kept = current(since).filter(([id]) => id !== orderId);
  notesOf(page).set(orderId, {
    since,
    before,
    sawSending: false,
    answered: false,
  });
  write({ ...Object.fromEntries(kept), [orderId]: { userId, since } }, true);
  return since;
}

/** The entries whose follow-up time is not over. */
function current(now: number) {
  return Object.entries(parse(readRaw())).filter(
    ([, entry]) => Math.abs(now - entry.since) < sendFollowUpMs,
  );
}

function change(
  page: object | null,
  orderId: string,
  since: number,
  next: (
    send: StoredSend,
    seen: SendNotes,
  ) => { send: StoredSend; seen: SendNotes } | null,
) {
  const send = parse(readRaw())[orderId];
  // Only the send started then: an older answer never touches a newer one.
  if (send?.since !== since) return;
  const changed = next(send, page ? seenBy(page, orderId, since) : noNotes);
  if (changed && page)
    notesOf(page).set(orderId, { ...changed.seen, since: changed.send.since });
  const rest = current(Date.now()).filter(([id]) => id !== orderId);
  write(
    Object.fromEntries(changed ? [...rest, [orderId, changed.send]] : rest),
    changed !== null && page !== null,
  );
}

/** The server says the order is already being sent: follow it from now. */
export function restartRememberedSend(
  page: object,
  orderId: string,
  since: number,
): void {
  change(page, orderId, since, (send, seen) => ({
    send: { ...send, since: Date.now() },
    seen: { ...seen, answered: true },
  }));
}

/** A read showed the order `SENDING`. */
export function markRememberedSending(
  page: object,
  orderId: string,
  since: number,
): void {
  change(page, orderId, since, (send, seen) => ({
    send,
    seen: { ...seen, sawSending: true },
  }));
}

/** The send ended, or its follow-up time is over. */
export function forgetRememberedSend(orderId: string, since: number): void {
  change(null, orderId, since, () => null);
}

/** Forgets every send of the tab, when its session ends or its user changes. */
export function forgetRememberedSends(): void {
  write({});
}
