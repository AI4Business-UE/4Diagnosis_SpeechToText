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

async function enterRecording() {
  await act(async () => {
    wsManager.dispatchEvent(new CustomEvent("open"));
  });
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
    vi.spyOn(wsManager, "sendMessage").mockImplementation(() => {});
  });

  afterEach(async () => {
    cleanup();
    await resetControllerState();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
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
    localStorage.setItem(
      "selectedPatient",
      JSON.stringify({
        organ: "Wątroba",
        name: "Jan Kowalski",
        age: "45",
        pesel: "75010101234",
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
