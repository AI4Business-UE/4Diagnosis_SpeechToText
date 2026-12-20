import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type RuntimeListener = (message: unknown, sender: { tab?: { id?: number; url?: string } }) => boolean;

let listener: RuntimeListener;
let tabSend: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  vi.resetModules();
  tabSend = vi.fn(async (tabId: number) => {
    if (tabId === 7) {
      return {
        results: [
          { field: "organ", status: "filled", strategy: "selector" },
          { field: "description", status: "filled", strategy: "selector" },
        ],
      };
    }
    return undefined;
  });

  vi.stubGlobal("chrome", {
    storage: {
      local: {
        get: vi.fn(async () => ({})),
        set: vi.fn(async () => undefined),
      },
    },
    tabs: {
      query: vi.fn(async () => [{ id: 7, url: "http://localhost:3011/" }]),
      sendMessage: tabSend,
    },
    runtime: {
      onMessage: {
        addListener: vi.fn((callback: RuntimeListener) => {
          listener = callback;
        }),
      },
      sendMessage: vi.fn(async () => undefined),
    },
  });

  await import("../src/background/index");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function resultMessage() {
  const call = tabSend.mock.calls.find(([tabId]) => tabId === 1);
  return call?.[1] as { type: string; report: { overall: string; fields: unknown[]; detail?: string } };
}

describe("Transfer background", () => {
  it("fills and reports only the requested fields", async () => {
    listener(
      {
        type: "rx:transfer-request",
        version: 2,
        transferId: "t-1",
        metadata: { organ: "Wątroba", description: "Opis makroskopowy" },
        fields: ["description"],
      },
      { tab: { id: 1, url: "http://localhost:3010/record-macroscopic" } },
    );

    await vi.waitFor(() => expect(resultMessage()).toBeDefined());

    expect(tabSend).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        type: "rx:fill",
        fields: ["description"],
        metadata: { organ: "Wątroba", description: "Opis makroskopowy" },
      }),
    );
    expect(resultMessage().report).toMatchObject({
      overall: "ok",
      fields: [{ field: "description", status: "filled", strategy: "selector" }],
    });
  });

  it("rejects a request whose field list is empty or contains unknown fields", async () => {
    listener(
      {
        type: "rx:transfer-request",
        version: 2,
        transferId: "t-invalid",
        metadata: { description: "Opis" },
        fields: ["nieznane"],
      },
      { tab: { id: 1, url: "http://localhost:3010/record-macroscopic" } },
    );

    await vi.waitFor(() => expect(resultMessage()).toBeDefined());

    expect(tabSend).not.toHaveBeenCalledWith(7, expect.anything());
    expect(resultMessage().report).toMatchObject({
      overall: "error",
      detail: "Nieprawidłowe żądanie Transfer",
    });
  });

  it("asks to refresh the Target Page when its content script is unreachable", async () => {
    tabSend.mockImplementation(async (tabId: number) => {
      if (tabId === 7) {
        throw new Error("Could not establish connection. Receiving end does not exist.");
      }
      return undefined;
    });

    listener(
      {
        type: "rx:transfer-request",
        version: 2,
        transferId: "t-stale-target",
        metadata: { description: "Opis" },
        fields: ["description"],
      },
      { tab: { id: 1, url: "http://localhost:3010/record-macroscopic" } },
    );

    await vi.waitFor(() => expect(resultMessage()).toBeDefined());

    expect(resultMessage().report).toMatchObject({
      overall: "error",
      fields: [],
      detail: "Odśwież stronę docelową i spróbuj ponownie.",
    });
  });

  it("uses a generic target failure detail for unexpected messaging errors", async () => {
    tabSend.mockImplementation(async (tabId: number) => {
      if (tabId === 7) {
        throw new Error("Unexpected target messaging failure");
      }
      return undefined;
    });

    listener(
      {
        type: "rx:transfer-request",
        version: 2,
        transferId: "t-other-target-error",
        metadata: { description: "Opis" },
        fields: ["description"],
      },
      { tab: { id: 1, url: "http://localhost:3010/record-macroscopic" } },
    );

    await vi.waitFor(() => expect(resultMessage()).toBeDefined());

    expect(resultMessage().report).toMatchObject({
      overall: "error",
      fields: [],
      detail: "Nie udało się przenieść danych na stronę docelową. Spróbuj ponownie.",
    });
  });

  it("keeps the timeout detail when the Target Page genuinely does not respond", async () => {
    vi.useFakeTimers();
    try {
      tabSend.mockImplementation((tabId: number) => {
        if (tabId === 7) return new Promise(() => undefined);
        return Promise.resolve(undefined);
      });

      listener(
        {
          type: "rx:transfer-request",
          version: 2,
          transferId: "t-timeout",
          metadata: { description: "Opis" },
          fields: ["description"],
        },
        { tab: { id: 1, url: "http://localhost:3010/record-macroscopic" } },
      );

      await vi.advanceTimersByTimeAsync(5000);

      expect(resultMessage().report).toMatchObject({
        overall: "error",
        fields: [],
        detail: "Strona docelowa nie odpowiada",
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports an unsupported contract version instead of guessing", async () => {
    listener(
      {
        type: "rx:transfer-request",
        version: 1,
        transferId: "t-old",
        metadata: { description: "Opis" },
        fields: ["description"],
      },
      { tab: { id: 1, url: "http://localhost:3010/record-description" } },
    );

    await vi.waitFor(() => expect(resultMessage()).toBeDefined());

    expect(resultMessage().report).toMatchObject({
      overall: "error",
      detail: "Nieobsługiwana wersja kontraktu Transfer",
    });
  });
});
