import { z } from "zod";

// A send this tab started, or that the server said was already running, is
// remembered in the tab until a read says how it ended or its follow-up time
// runs out, so leaving or reloading the order cannot offer the send again too
// early. Only the order id, the user who sent it, times and counts are kept:
// never customer data or a server answer. Each entry is ignored for any other
// user, and the whole memory goes when the session ends.

const storageKey = "distrilux-order-sends";

/** How long a send is followed without news from the server. */
export const sendFollowUpMs = 125_000;

const rememberedSendSchema = z.object({
  userId: z.string().min(1),
  /** When the follow-up started: the activation, or the answer that the order was already being sent. */
  since: z.number(),
  /** The status, history entries and refusals of the order at the activation. */
  statusBefore: z.string().min(1),
  historyBefore: z.number().int().min(0),
  refusalsBefore: z.number().int().min(0),
  /** Whether a read showed the order `SENDING` since then. */
  sawSending: z.boolean(),
  /** Whether the server answered that the order was already being sent. */
  answered: z.boolean(),
});

const memorySchema = z.record(z.string(), rememberedSendSchema);

export type RememberedSend = z.infer<typeof rememberedSendSchema>;
type Memory = z.infer<typeof memorySchema>;

// Used only when the browser blocks storage for the site.
let unstored: string | null = null;
const listeners = new Set<() => void>();

/** The raw memory, stable while it does not change. */
export function sendMemorySnapshot(): string | null {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return unstored;
  }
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

function write(memory: Memory) {
  const raw = Object.keys(memory).length > 0 ? JSON.stringify(memory) : null;
  if (raw === sendMemorySnapshot()) return;
  try {
    if (raw === null) sessionStorage.removeItem(storageKey);
    else sessionStorage.setItem(storageKey, raw);
  } catch {
    unstored = raw;
  }
  for (const listener of listeners) listener();
}

/** The send this user left for the order in a snapshot, if any. */
export function rememberedSend(
  snapshot: string | null,
  orderId: string,
  userId: string,
): RememberedSend | null {
  const send = parse(snapshot)[orderId];
  return send && userId !== "" && send.userId === userId ? send : null;
}

/**
 * Remembers a send activated now, dropping the ones whose follow-up time is
 * over, and returns when it started.
 */
export function rememberSend(
  orderId: string,
  send: Omit<RememberedSend, "since" | "sawSending" | "answered">,
  since = Date.now(),
): number {
  if (!send.userId) return since;
  const kept = current(since).filter(([id]) => id !== orderId);
  write({
    ...Object.fromEntries(kept),
    [orderId]: { ...send, since, sawSending: false, answered: false },
  });
  return since;
}

/** The entries whose follow-up time is not over. */
function current(now: number) {
  return Object.entries(parse(sendMemorySnapshot())).filter(
    ([, entry]) => Math.abs(now - entry.since) < sendFollowUpMs,
  );
}

function change(
  orderId: string,
  since: number,
  next: (send: RememberedSend) => RememberedSend | null,
) {
  const memory = parse(sendMemorySnapshot());
  const send = memory[orderId];
  // Only the send started then: an older answer never touches a newer one.
  if (send?.since !== since) return;
  const changed = next(send);
  const rest = current(Date.now()).filter(([id]) => id !== orderId);
  write(Object.fromEntries(changed ? [...rest, [orderId, changed]] : rest));
}

/** The server says the order is already being sent: follow it from now. */
export function restartRememberedSend(orderId: string, since: number): void {
  change(orderId, since, (send) => ({
    ...send,
    since: Date.now(),
    answered: true,
  }));
}

/** A read showed the order `SENDING`. */
export function markRememberedSending(orderId: string, since: number): void {
  change(orderId, since, (send) => ({ ...send, sawSending: true }));
}

/** The send ended, or its follow-up time is over. */
export function forgetRememberedSend(orderId: string, since: number): void {
  change(orderId, since, () => null);
}

/** Forgets every send of the tab, when its session ends. */
export function forgetRememberedSends(): void {
  write({});
}
