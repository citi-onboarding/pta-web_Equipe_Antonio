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

function current(id = order, userId = seller) {
  return rememberedSend(sendMemorySnapshot(), id, userId);
}

afterEach(() => {
  vi.restoreAllMocks();
  forgetRememberedSends();
  sessionStorage.clear();
});

describe("send memory", () => {
  it("keeps a send for the user who activated it only", () => {
    const since = rememberSend(order, {
      userId: seller,
      statusBefore: "DRAFT",
      historyBefore: 1,
      refusalsBefore: 1,
    });

    expect(current()).toEqual({
      userId: seller,
      since,
      statusBefore: "DRAFT",
      historyBefore: 1,
      refusalsBefore: 1,
      sawSending: false,
      answered: false,
    });
    expect(current(order, "another-user")).toBeNull();
    expect(current(order, "")).toBeNull();
    expect(current(other)).toBeNull();
  });

  it("keeps nothing without a user", () => {
    rememberSend(order, {
      userId: "",
      statusBefore: "DRAFT",
      historyBefore: 1,
      refusalsBefore: 0,
    });

    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it("lets an answer change only the send started with it", () => {
    const first = rememberSend(
      order,
      {
        userId: seller,
        statusBefore: "DRAFT",
        historyBefore: 1,
        refusalsBefore: 0,
      },
      1,
    );
    const second = rememberSend(
      order,
      {
        userId: seller,
        statusBefore: "DRAFT",
        historyBefore: 1,
        refusalsBefore: 0,
      },
      2,
    );

    markRememberedSending(order, first);
    forgetRememberedSend(order, first);
    expect(current()).toMatchObject({ since: second, sawSending: false });

    markRememberedSending(order, second);
    expect(current()).toMatchObject({ since: second, sawSending: true });
    vi.spyOn(Date, "now").mockReturnValue(50);
    restartRememberedSend(order, second);
    expect(current()).toMatchObject({
      since: 50,
      sawSending: true,
      answered: true,
    });

    forgetRememberedSend(order, 50);
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it("drops the sends whose follow-up time is over", () => {
    rememberSend(
      other,
      {
        userId: seller,
        statusBefore: "DRAFT",
        historyBefore: 1,
        refusalsBefore: 0,
      },
      1_000,
    );

    rememberSend(
      order,
      {
        userId: seller,
        statusBefore: "DRAFT",
        historyBefore: 1,
        refusalsBefore: 0,
      },
      1_000 + sendFollowUpMs,
    );

    expect(current(other)).toBeNull();
    expect(current()).not.toBeNull();
  });

  it.each([
    ["text that is not JSON", "{"],
    ["an entry outside the shape", JSON.stringify({ [order]: { since: "x" } })],
  ])("ignores %s", (_name, value) => {
    sessionStorage.setItem(key, value);

    expect(current()).toBeNull();
    forgetRememberedSends();
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  it("tells subscribers about each change, until they leave", () => {
    const listener = vi.fn();
    const leave = subscribeToSendMemory(listener);

    const since = rememberSend(order, {
      userId: seller,
      statusBefore: "DRAFT",
      historyBefore: 1,
      refusalsBefore: 0,
    });
    forgetRememberedSend(order, since);
    forgetRememberedSends();
    leave();
    rememberSend(order, {
      userId: seller,
      statusBefore: "DRAFT",
      historyBefore: 1,
      refusalsBefore: 0,
    });

    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("keeps the sends in the page when the browser blocks storage", () => {
    const blocked = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked);

    const since = rememberSend(order, {
      userId: seller,
      statusBefore: "DRAFT",
      historyBefore: 1,
      refusalsBefore: 0,
    });
    expect(current()).toMatchObject({ since });

    forgetRememberedSends();
    expect(current()).toBeNull();
  });
});
