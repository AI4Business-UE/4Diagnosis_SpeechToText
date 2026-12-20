import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Navigate, Route, Routes } from "react-router-dom";

import App from "@/App";
import { ToastProvider } from "@/contexts/ToastContext";
import { recrodingMessageController } from "@/lib/controllers/RecordingMessageController";
import { audioStreamManager } from "@/lib/managers/AudioStreamManager";
import { wsManager } from "@/lib/managers/WebSocketConnectionManager";
import ToastContainer from "@/ui/components/ToastContainer";
import KeywordDictionary from "@/ui/pages/KeywordDictionary";
import MacroscopicRecorder from "@/ui/pages/MacroscopicRecorder";
import Recorder from "@/ui/pages/Recorder";
import {
  TRANSFER_CHANNEL,
  TRANSFER_CONTRACT_VERSION,
  type TransferReport,
} from "@/types/transfer";

function renderAt(initialPath: string) {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/record-description" element={<Recorder />} />
          <Route path="/record-macroscopic" element={<MacroscopicRecorder />} />
          <Route path="/keywords" element={<KeywordDictionary />} />
          <Route path="*" element={<Navigate to="/record-macroscopic" replace />} />
        </Routes>
      </MemoryRouter>
      <ToastContainer />
    </ToastProvider>,
  );
}

function mockCatalogApi() {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([]), { status: 200 })));
}

const PATIENT_METADATA_STORAGE_KEY = "patientMetadata";

const FULL_METADATA = {
  organ: "Wątroba",
  name: "Jan Kowalski",
  age: "45",
  pesel: "75010101234",
  description: "Opis badania pacjenta.",
};

type RecorderFields = {
  organ: HTMLTextAreaElement;
  name: HTMLInputElement;
  age: HTMLInputElement;
  pesel: HTMLInputElement;
  description: HTMLTextAreaElement;
};

function getRecorderFields(): RecorderFields {
  return {
    organ: screen.getByPlaceholderText("Nazwa narządu") as HTMLTextAreaElement,
    name: screen.getByPlaceholderText("Imię i nazwisko pacjenta") as HTMLInputElement,
    age: screen.getByPlaceholderText("Wiek") as HTMLInputElement,
    pesel: screen.getByPlaceholderText("PESEL") as HTMLInputElement,
    description: screen.getByPlaceholderText(/^Transkrypcja pojawi się/) as HTMLTextAreaElement,
  };
}

function expectRecorderFields(expected: Partial<Record<keyof RecorderFields, string>>) {
  const fields = getRecorderFields();
  for (const key of Object.keys(expected) as (keyof RecorderFields)[]) {
    expect(fields[key].value).toBe(expected[key]);
  }
}

async function fillRecorderFields(
  user: ReturnType<typeof userEvent.setup>,
  values: Partial<Record<keyof RecorderFields, string>> = FULL_METADATA,
) {
  const fields = getRecorderFields();
  for (const key of Object.keys(values) as (keyof RecorderFields)[]) {
    await user.type(fields[key], values[key] ?? "");
  }
}

function expectMetadataSent(
  sendMessage: ReturnType<typeof vi.mocked<typeof wsManager.sendMessage>>,
  expected: Partial<typeof FULL_METADATA>,
  acceptedTypes: readonly string[] = ["metadata", "metadata_update"],
) {
  expect(
    sendMessage.mock.calls.some(
      ([message]) =>
        acceptedTypes.includes(message.type) &&
        JSON.stringify(message.metadata) === JSON.stringify(expected),
    ),
  ).toBe(true);
}

async function dispatchWebSocketEvent(type: "open" | "close") {
  await act(async () => {
    wsManager.dispatchEvent(new Event(type));
  });
}

async function enterRecording() {
  await dispatchWebSocketEvent("open");
  await act(async () => {
    audioStreamManager.dispatchEvent(new CustomEvent("stream_open"));
  });
}

async function resetControllerState() {
  await act(async () => {
    wsManager.dispatchEvent(new CustomEvent("close"));
  });
}

describe("Recording pages", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.spyOn(wsManager, "sendMessage").mockImplementation(() => {});
  });

  afterEach(async () => {
    cleanup();
    await resetControllerState();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
    window.history.pushState({}, "", "/");
  });

  it("keeps the original five-field Patient Metadata form on /record-description", () => {
    renderAt("/record-description");

    expect(screen.getByRole("heading", { name: "Dane pacjenta" })).toBeTruthy();
    expect(screen.getByText("Badany narząd")).toBeTruthy();
    expect(screen.getByText("Imię i nazwisko")).toBeTruthy();
    expect(screen.getByText("Wiek")).toBeTruthy();
    expect(screen.getByText("PESEL")).toBeTruthy();
    expect(screen.getByText("Opis badania")).toBeTruthy();
    expect(screen.queryByText("Opis makroskopowy")).toBeNull();
  });

  it("renders only the macroscopic description field on /record-macroscopic", () => {
    renderAt("/record-macroscopic");

    expect(screen.getByText("Opis makroskopowy")).toBeTruthy();
    expect(screen.getByPlaceholderText(/^Transkrypcja pojawi się/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Wyczyść opis" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Przenieś do formularza" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Słownik" })).toBeTruthy();

    expect(screen.queryByText("Dane pacjenta")).toBeNull();
    expect(screen.queryByText("Badany narząd")).toBeNull();
    expect(screen.queryByText("Imię i nazwisko")).toBeNull();
    expect(screen.queryByText("Wiek")).toBeNull();
    expect(screen.queryByText("PESEL")).toBeNull();
    expect(screen.queryByText("Opis badania")).toBeNull();
  });

  it("makes the macroscopic field label larger than standard field labels", () => {
    renderAt("/record-macroscopic");
    const macroscopicLabel = screen.getByText("Opis makroskopowy");
    const macroscopicSize = Number(macroscopicLabel.className.match(/text-(\w+)/)?.[1] === "base" ? 16 : 0);

    cleanup();
    renderAt("/record-description");
    const standardLabel = screen.getByText("Opis badania");
    const standardSize = Number(standardLabel.className.match(/text-(\w+)/)?.[1] === "sm" ? 14 : 0);

    expect(macroscopicSize).toBeGreaterThan(standardSize);
  });

  it("redirects / and unknown paths to /record-macroscopic", async () => {
    window.history.pushState({}, "", "/");
    const first = render(
      <ToastProvider>
        <App />
      </ToastProvider>,
    );
    expect(await screen.findByText("Opis makroskopowy")).toBeTruthy();
    expect(window.location.pathname).toBe("/record-macroscopic");
    first.unmount();

    window.history.pushState({}, "", "/nieznana-sciezka");
    render(
      <ToastProvider>
        <App />
      </ToastProvider>,
    );
    expect(await screen.findByText("Opis makroskopowy")).toBeTruthy();
    expect(window.location.pathname).toBe("/record-macroscopic");
  });

  it("loads and sends only the description field from the macroscopic form", async () => {
    const user = userEvent.setup();
    sessionStorage.setItem(
      PATIENT_METADATA_STORAGE_KEY,
      JSON.stringify({
        ...FULL_METADATA,
        description: "Opis z pamięci",
      }),
    );
    const sendMessage = vi.mocked(wsManager.sendMessage);
    renderAt("/record-macroscopic");

    const textarea = screen.getByPlaceholderText(/^Transkrypcja pojawi się/) as HTMLTextAreaElement;
    expect(textarea.value).toBe("Opis z pamięci");

    await user.type(textarea, "!");
    expect(sendMessage).toHaveBeenLastCalledWith({
      type: "metadata_update",
      metadata: { description: "Opis z pamięci!" },
    });

    act(() => {
      recrodingMessageController.dispatchEvent(
        new CustomEvent("form_data", {
          detail: {
            data: {
              organ: "Płuco",
              name: "Anna Nowak",
              age: "30",
              pesel: "90010101234",
              description: "Nowy opis z backendu",
            },
            callback: () => {},
          },
        }),
      );
    });

    expect(textarea.value).toBe("Nowy opis z backendu");
    const metadataPayloads = sendMessage.mock.calls.map(
      ([message]) => message.metadata as Record<string, unknown>,
    );
    expect(metadataPayloads.length).toBeGreaterThan(0);
    for (const payload of metadataPayloads) {
      expect(Object.keys(payload)).toEqual(["description"]);
    }
  });

  it("transfers only description from the macroscopic form and shows a 1/1 toast", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "postMessage");
    renderAt("/record-macroscopic");

    await user.type(
      screen.getByPlaceholderText(/^Transkrypcja pojawi się/),
      "Opis makroskopowy zmiany.",
    );
    await user.click(screen.getByRole("button", { name: "Przenieś do formularza" }));

    const calls = vi.mocked(window.postMessage).mock.calls;
    const [payload] = calls[calls.length - 1] as unknown as [Record<string, unknown>, string];
    expect(payload).toMatchObject({
      channel: TRANSFER_CHANNEL,
      version: TRANSFER_CONTRACT_VERSION,
      type: "transfer-request",
      metadata: { description: "Opis makroskopowy zmiany." },
      fields: ["description"],
    });

    const report: TransferReport = {
      transferId: payload.transferId as string,
      timestamp: new Date().toISOString(),
      overall: "ok",
      durationMs: 12,
      fields: [{ field: "description", status: "filled", strategy: "selector" }],
    };
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          source: window,
          data: {
            channel: TRANSFER_CHANNEL,
            version: TRANSFER_CONTRACT_VERSION,
            type: "transfer-result",
            transferId: report.transferId,
            report,
          },
        }),
      );
    });

    expect(await screen.findByText(/Przeniesiono dane do formularza \(1\/1\)/)).toBeTruthy();
  });

  it.each([
    ["/record-description", "Dane pacjenta"],
    ["/record-macroscopic", "Opis makroskopowy"],
  ])("returns from Słownik to the recording form the link state came from (%s)", async (path, expected) => {
    const user = userEvent.setup();
    mockCatalogApi();
    renderAt(path);

    await user.click(screen.getByRole("link", { name: "Słownik" }));
    await screen.findByRole("heading", { name: "Słownik" });
    await user.click(screen.getByRole("link", { name: "Wróć do nagrywania" }));

    if (expected === "Dane pacjenta") {
      expect(await screen.findByRole("heading", { name: expected })).toBeTruthy();
    } else {
      expect(await screen.findByText(expected)).toBeTruthy();
    }
  });

  it("keeps all five Patient Metadata fields across navigation to Słownik and back", async () => {
    const user = userEvent.setup();
    mockCatalogApi();
    renderAt("/record-description");

    await fillRecorderFields(user);

    await user.click(screen.getByRole("link", { name: "Słownik" }));
    await screen.findByRole("heading", { name: "Słownik" });
    await user.click(screen.getByRole("link", { name: "Wróć do nagrywania" }));

    expect(await screen.findByRole("heading", { name: "Dane pacjenta" })).toBeTruthy();
    expectRecorderFields(FULL_METADATA);
  });

  it("restores all five Patient Metadata fields after remounting the recording page", async () => {
    const user = userEvent.setup();
    const first = renderAt("/record-description");

    await fillRecorderFields(user);
    first.unmount();

    renderAt("/record-description");
    expectRecorderFields(FULL_METADATA);
  });

  it("persists backend form_data updates and clearing only the description", async () => {
    const user = userEvent.setup();
    const first = renderAt("/record-description");

    act(() => {
      recrodingMessageController.dispatchEvent(
        new CustomEvent("form_data", {
          detail: {
            data: FULL_METADATA,
            callback: () => {},
          },
        }),
      );
    });
    first.unmount();

    renderAt("/record-description");
    expectRecorderFields(FULL_METADATA);

    await user.click(screen.getByRole("button", { name: "Wyczyść opis" }));
    cleanup();
    renderAt("/record-description");
    expectRecorderFields({ ...FULL_METADATA, description: "" });
  });

  it("removes the legacy localStorage selectedPatient entry and never stores Patient Metadata in localStorage", async () => {
    const user = userEvent.setup();
    localStorage.setItem("selectedPatient", JSON.stringify(FULL_METADATA));
    renderAt("/record-description");

    expect(localStorage.getItem("selectedPatient")).toBeNull();
    expectRecorderFields({ organ: "", name: "", age: "", pesel: "", description: "" });

    const fields = getRecorderFields();
    await user.type(fields.organ, "Płuco");
    expect(localStorage.length).toBe(0);
    expect(localStorage.getItem("selectedPatient")).toBeNull();
  });

  it("recovers from corrupt sessionStorage data and fills missing fields with empty values", async () => {
    const user = userEvent.setup();
    sessionStorage.setItem(PATIENT_METADATA_STORAGE_KEY, "{to nie jest json");
    const first = renderAt("/record-description");

    expectRecorderFields({ organ: "", name: "", age: "", pesel: "", description: "" });
    await user.type(getRecorderFields().organ, "Serce");
    first.unmount();

    sessionStorage.setItem(PATIENT_METADATA_STORAGE_KEY, JSON.stringify({ organ: "Płuco", age: 12 }));
    renderAt("/record-description");
    expectRecorderFields({ organ: "Płuco", name: "", age: "", pesel: "", description: "" });

    await user.type(getRecorderFields().name, "Anna Nowak");
    expectRecorderFields({ organ: "Płuco", name: "Anna Nowak", age: "", pesel: "", description: "" });
  });

  it("continues working when sessionStorage access throws", async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Storage blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage blocked");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("Storage blocked");
    });
    const sendMessage = vi.mocked(wsManager.sendMessage);

    renderAt("/record-description");
    expectRecorderFields({ organ: "", name: "", age: "", pesel: "", description: "" });

    await user.type(getRecorderFields().organ, "Nerka");
    expectRecorderFields({ organ: "Nerka" });
    expect(sendMessage).toHaveBeenLastCalledWith({
      type: "metadata_update",
      metadata: {
        organ: "Nerka",
        name: "",
        age: "",
        pesel: "",
        description: "",
      },
    });
  });

  it("sends restored Patient Metadata to the backend when the WebSocket connection opens", async () => {
    sessionStorage.setItem(PATIENT_METADATA_STORAGE_KEY, JSON.stringify(FULL_METADATA));
    const sendMessage = vi.mocked(wsManager.sendMessage);
    renderAt("/record-description");

    await dispatchWebSocketEvent("open");

    expectMetadataSent(sendMessage, FULL_METADATA);

    await dispatchWebSocketEvent("close");
  });

  it("sends restored full Patient Metadata when the WebSocket opens on the macroscopic form", async () => {
    sessionStorage.setItem(PATIENT_METADATA_STORAGE_KEY, JSON.stringify(FULL_METADATA));
    const sendMessage = vi.mocked(wsManager.sendMessage);
    renderAt("/record-macroscopic");

    await dispatchWebSocketEvent("open");

    expectMetadataSent(sendMessage, FULL_METADATA, ["metadata"]);

    await dispatchWebSocketEvent("close");
  });

  it("sends restored Patient Metadata as part of recording_start without a duplicate metadata message", async () => {
    sessionStorage.setItem(PATIENT_METADATA_STORAGE_KEY, JSON.stringify(FULL_METADATA));
    const sendMessage = vi.mocked(wsManager.sendMessage);
    const user = userEvent.setup();
    renderAt("/record-description");

    await dispatchWebSocketEvent("open");
    sendMessage.mockClear();

    await user.click(screen.getByRole("button", { name: "Start" }));

    expectMetadataSent(sendMessage, FULL_METADATA, ["recording_start"]);
    expect(
      sendMessage.mock.calls.some(
        ([message]) => message.type === "metadata" || message.type === "metadata_update",
      ),
    ).toBe(false);

    await dispatchWebSocketEvent("close");
  });

  it("does not clear Patient Metadata when recording starts and stops", async () => {
    const user = userEvent.setup();
    renderAt("/record-description");
    await fillRecorderFields(user);

    await dispatchWebSocketEvent("open");
    await user.click(screen.getByRole("button", { name: "Start" }));
    expectRecorderFields(FULL_METADATA);

    await act(async () => {
      audioStreamManager.dispatchEvent(new CustomEvent("stream_open"));
    });
    await user.click(screen.getByRole("button", { name: "Stop" }));

    expectRecorderFields(FULL_METADATA);
    expect(JSON.parse(sessionStorage.getItem(PATIENT_METADATA_STORAGE_KEY) as string)).toEqual(
      FULL_METADATA,
    );
  });

  it("does not clear Patient Metadata during Transfer", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "postMessage");
    renderAt("/record-description");
    await fillRecorderFields(user);

    await user.click(screen.getByRole("button", { name: "Przenieś do formularza" }));

    expectRecorderFields(FULL_METADATA);
    expect(JSON.parse(sessionStorage.getItem(PATIENT_METADATA_STORAGE_KEY) as string)).toEqual(
      FULL_METADATA,
    );
  });

  it("does not clear Patient Metadata when the WebSocket disconnects", async () => {
    const user = userEvent.setup();
    renderAt("/record-description");
    await fillRecorderFields(user);

    await dispatchWebSocketEvent("open");
    await dispatchWebSocketEvent("close");

    expectRecorderFields(FULL_METADATA);
    expect(JSON.parse(sessionStorage.getItem(PATIENT_METADATA_STORAGE_KEY) as string)).toEqual(
      FULL_METADATA,
    );
  });

  it.each([
    ["/record-description", "Dane pacjenta"],
    ["/record-macroscopic", "Opis makroskopowy"],
  ])("keeps Słownik as an active link while idle and connected (%s)", async (path) => {
    const user = userEvent.setup();
    mockCatalogApi();
    renderAt(path);

    await act(async () => {
      wsManager.dispatchEvent(new CustomEvent("open"));
    });

    await user.click(screen.getByRole("link", { name: "Słownik" }));
    expect(await screen.findByRole("heading", { name: "Słownik" })).toBeTruthy();
  });

  it.each([
    ["/record-description", "Dane pacjenta"],
    ["/record-macroscopic", "Opis makroskopowy"],
  ])("disables Słownik while recording and blocks activation (%s)", async (path, expected) => {
    const user = userEvent.setup();
    mockCatalogApi();
    renderAt(path);

    await enterRecording();

    expect(screen.getByText("Słownik").getAttribute("aria-disabled")).toBe("true");
    expect(screen.queryByRole("link", { name: "Słownik" })).toBeNull();

    await user.click(screen.getByText("Słownik"));
    await user.keyboard("{Enter}");

    expect(screen.queryByRole("heading", { name: "Słownik" })).toBeNull();
    expect(screen.getByText(expected)).toBeTruthy();
  });

  it.each([
    ["/record-description", "Dane pacjenta"],
    ["/record-macroscopic", "Opis makroskopowy"],
  ])("disables Słownik while finalizing and blocks activation (%s)", async (path, expected) => {
    const user = userEvent.setup();
    mockCatalogApi();
    renderAt(path);

    await enterRecording();
    await user.click(screen.getByRole("button", { name: "Stop" }));

    expect(screen.getByText("Słownik").getAttribute("aria-disabled")).toBe("true");
    expect(screen.queryByRole("link", { name: "Słownik" })).toBeNull();

    await user.click(screen.getByText("Słownik"));
    await user.keyboard("{Enter}");

    expect(screen.queryByRole("heading", { name: "Słownik" })).toBeNull();
    expect(screen.getByText(expected)).toBeTruthy();
  });
});
