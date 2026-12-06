import { afterEach, describe, expect, it, vi } from "vitest";

import {
  forgetRememberedSend,
  forgetRememberedSends,
  markRememberedSending,
  rememberedSend,
  rememberSend,
  restartRememberedSend,
  sendFollowUpMs,
  sendMemorySnapshot,
  subscribeToSendMemory,
} from "../lib/send-memory";

const order = "0f104afd-213b-4d73-a857-d24f8c047f7a";
const other = "5b6c7d8e-9f0a-4b1c-8d2e-3f4a5b6c7d8e";
const seller = "3f2c1e4a-8b7d-4c6e-9a1f-2b3c4d5e6f70";
const key = "distrilux-order-sends";
const draft = { status: "DRAFT", history: 1, refusals: 1 };
// Each page has its own query cache: a reload starts another one.
const page = {};

function current(id = order, userId = seller, reader: object = page) {
  return rememberedSend(sendMemorySnapshot(), reader, id, userId);
}

afterEach(() => {
  vi.restoreAllMocks();
  forgetRememberedSends();
  sessionStorage.clear();
});

describe("send memory", () => {
  it("keeps a send for the user who activated it only", () => {
    const since = rememberSend(page, order, seller, draft);

    expect(current()).toEqual({
      userId: seller,
      since,
      notes: { before: draft, sawSending: false, answered: false },
    });
    expect(current(order, "another-user")).toBeNull();
    expect(current(order, "")).toBeNull();
    expect(current(other)).toBeNull();
  });

  it("keeps only the order id, the user and the time in the tab", () => {
    const since = rememberSend(page, order, seller, draft);
    markRememberedSending(page, order, since);

    expect(JSON.parse(sessionStorage.getItem(key) ?? "")).toEqual({
      [order]: { userId: seller, since },
    });
  });

  it("loses what the page saw on a reload, keeping the send", () => {
    const since = rememberSend(page, order, seller, draft);
    markRememberedSending(page, order, since);

    expect(current(order, seller, {})).toEqual({
      userId: seller,
      since,
      notes: { sawSending: false, answered: false },
    });
  });

  it("keeps nothing without a user", () => {
    rememberSend(page, order, "", draft);

    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it("lets an answer change only the send started with it", () => {
    const first = rememberSend(page, order, seller, draft, 1);
    const second = rememberSend(page, order, seller, draft, 2);

    markRememberedSending(page, order, first);
    forgetRememberedSend(order, first);
    expect(current()).toMatchObject({
      since: second,
      notes: { sawSending: false },
    });

    markRememberedSending(page, order, second);
    expect(current()).toMatchObject({
      since: second,
      notes: { sawSending: true },
    });
    vi.spyOn(Date, "now").mockReturnValue(50);
    restartRememberedSend(page, order, second);
    expect(current()).toMatchObject({
      since: 50,
      notes: { before: draft, sawSending: true, answered: true },
    });

    forgetRememberedSend(order, 50);
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it("drops the sends whose follow-up time is over", () => {
    rememberSend(page, other, seller, draft, 1_000);

    rememberSend(page, order, seller, draft, 1_000 + sendFollowUpMs);

    expect(current(other)).toBeNull();
    expect(current()).not.toBeNull();
  });

  it.each([
    ["text that is not JSON", "{"],
    ["an entry outside the shape", JSON.stringify({ [order]: { since: "x" } })],
    [
      "an entry with more than the user and the time",
      JSON.stringify({
        [order]: { userId: seller, since: 1, status: "DRAFT" },
      }),
    ],
  ])("ignores %s", (_name, value) => {
    sessionStorage.setItem(key, value);

    expect(current()).toBeNull();
    forgetRememberedSends();
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it("tells subscribers about each change, until they leave", () => {
    const listener = vi.fn();
    const leave = subscribeToSendMemory(listener);

    const since = rememberSend(page, order, seller, draft);
    markRememberedSending(page, order, since);
    forgetRememberedSend(order, since);
    forgetRememberedSends();
    leave();
    rememberSend(page, order, seller, draft);

    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("keeps the sends in the page when the browser blocks storage", () => {
    const blocked = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked);

    const since = rememberSend(page, order, seller, draft);
    expect(current()).toMatchObject({ since });

    forgetRememberedSends();
    expect(current()).toBeNull();
  });
});
