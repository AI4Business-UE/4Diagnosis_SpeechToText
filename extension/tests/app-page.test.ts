import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  TRANSFER_CHANNEL,
  TRANSFER_CONTRACT_VERSION,
} from "../src/shared/contract";

type MessageListener = (event: MessageEvent) => void;

const STALE_DETAIL =
  "Rozszerzenie zostało przeładowane. Odśwież stronę źródłową i spróbuj ponownie.";
const GENERIC_FAILURE_DETAIL =
  "Nie udało się przekazać żądania Transfer do rozszerzenia. Spróbuj ponownie.";

const request = {
  channel: TRANSFER_CHANNEL,
  version: TRANSFER_CONTRACT_VERSION,
  type: "transfer-request",
  transferId: "t-stale",
  metadata: { organ: "Wątroba", description: "Tajny opis" },
  fields: ["organ", "description"],
};

let messageListeners: MessageListener[];
let postMessage: ReturnType<typeof vi.spyOn>;

async function loadAppPage(sendMessage: ReturnType<typeof vi.fn>) {
  vi.stubGlobal("chrome", {
    storage: { local: { get: vi.fn(), set: vi.fn() } },
    tabs: { query: vi.fn(), sendMessage: vi.fn() },
    runtime: {
      sendMessage,
      onMessage: { addListener: vi.fn() },
    },
  });
  await import("../src/content/app-page");
}

async function sendRequest() {
  window.dispatchEvent(
    new MessageEvent("message", { source: window, data: request }),
  );
}

beforeEach(() => {
  vi.resetModules();
  messageListeners = [];
  postMessage = vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
  const addEventListener = window.addEventListener.bind(window);
  vi.spyOn(window, "addEventListener").mockImplementation((type, listener, options) => {
    if (type === "message" && typeof listener === "function") {
      messageListeners.push(listener as MessageListener);
    }
    return addEventListener(type, listener, options);
  });
});

afterEach(() => {
  for (const listener of messageListeners) {
    window.removeEventListener("message", listener);
  }
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("app-page content script", () => {
  it("returns a refresh-source error result when runtime messaging throws synchronously", async () => {
    const sendMessage = vi.fn(() => {
      throw new Error("Extension context invalidated.");
    });
    await loadAppPage(sendMessage);

    await sendRequest();

    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledTimes(1));
    const [payload, origin] = postMessage.mock.calls[0] as [
      Record<string, unknown> & { report: Record<string, unknown> },
      string,
    ];
    expect(origin).toBe(window.location.origin);
    expect(payload).toMatchObject({
      channel: TRANSFER_CHANNEL,
      version: TRANSFER_CONTRACT_VERSION,
      type: "transfer-result",
      transferId: "t-stale",
      report: {
        transferId: "t-stale",
        overall: "error",
        fields: [],
        detail: STALE_DETAIL,
      },
    });
    expect(JSON.stringify(payload.report)).not.toContain("Wątroba");
    expect(JSON.stringify(payload.report)).not.toContain("Tajny opis");
  });

  it("returns a refresh-source error result when runtime messaging rejects", async () => {
    const sendMessage = vi.fn(async () => {
      throw new Error("Extension context invalidated.");
    });
    await loadAppPage(sendMessage);

    await sendRequest();

    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledTimes(1));
    expect(postMessage.mock.calls[0][0]).toMatchObject({
      channel: TRANSFER_CHANNEL,
      version: TRANSFER_CONTRACT_VERSION,
      type: "transfer-result",
      transferId: "t-stale",
      report: {
        transferId: "t-stale",
        overall: "error",
        fields: [],
        detail: STALE_DETAIL,
      },
    });
  });

  it("treats a missing runtime receiver as a stale extension context", async () => {
    const sendMessage = vi.fn(async () => {
      throw new Error("Could not establish connection. Receiving end does not exist.");
    });
    await loadAppPage(sendMessage);

    await sendRequest();

    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledTimes(1));
    expect(postMessage.mock.calls[0][0]).toMatchObject({
      report: {
        overall: "error",
        fields: [],
        detail: STALE_DETAIL,
      },
    });
  });

  it("uses a non-misleading error detail for other runtime messaging failures", async () => {
    const sendMessage = vi.fn(async () => {
      throw new Error("Unexpected runtime failure");
    });
    await loadAppPage(sendMessage);

    await sendRequest();

    await vi.waitFor(() => expect(postMessage).toHaveBeenCalledTimes(1));
    const [payload] = postMessage.mock.calls[0] as [
      { report: Record<string, unknown> },
      string,
    ];
    expect(payload.report).toMatchObject({
      transferId: "t-stale",
      overall: "error",
      fields: [],
      detail: GENERIC_FAILURE_DETAIL,
    });
    expect(JSON.stringify(payload.report)).not.toContain("Wątroba");
    expect(JSON.stringify(payload.report)).not.toContain("Tajny opis");
  });
});
