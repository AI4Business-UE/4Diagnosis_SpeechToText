import { TRANSFER_CONTRACT_VERSION, type BackgroundRequest } from "../shared/contract";
import {
  CONFIG_STORAGE_KEY,
  HISTORY_LIMIT,
  HISTORY_STORAGE_KEY,
  DEFAULT_CONFIG,
  activeProfile,
  matchesUrlPattern,
  type TransferConfig,
} from "../shared/config";
import { isMetadataKey, requestedMetadataKeys } from "../shared/metadata";
import type { FieldResult, TransferReport } from "../shared/report";
import { buildReport, errorReport } from "../core/report-builder";
import { queryTabsByUrl, sendMessageToTab, storageGet, storageSet } from "../shared/chrome-api";
import { hasMissingReceiver } from "../shared/messaging-errors";

/** Target tab must answer within this window (Q11). */
const TARGET_TIMEOUT_MS = 5000;

async function loadConfig(): Promise<TransferConfig> {
  const stored = await storageGet(CONFIG_STORAGE_KEY);
  const config = stored[CONFIG_STORAGE_KEY] as TransferConfig | undefined;
  return config ?? DEFAULT_CONFIG;
}

async function handleRequest(
  request: BackgroundRequest,
  senderTabId: number,
  senderUrl: string | undefined,
): Promise<void> {
  const startedAt = Date.now();
  const transferId = request.transferId;
  const fail = (detail: string) =>
    finish(
      senderTabId,
      errorReport({
        transferId,
        timestamp: new Date().toISOString(),
        durationMs: Date.now() - startedAt,
        detail,
      }),
    );

  if (request.version !== TRANSFER_CONTRACT_VERSION) {
    await fail("Nieobsługiwana wersja kontraktu Transfer");
    return;
  }

  if (
    !Array.isArray(request.fields) ||
    request.fields.length === 0 ||
    !request.fields.every(isMetadataKey)
  ) {
    await fail("Nieprawidłowe żądanie Transfer");
    return;
  }
  const fields = requestedMetadataKeys(request.fields);

  const config = await loadConfig();
  const profile = activeProfile(config);
  if (!profile) {
    await fail("Brak aktywnego profilu Transfer");
    return;
  }

  // Runtime gate (docs/adr/0001): only our app page may initiate a Transfer.
  if (!senderUrl || !matchesUrlPattern(profile.appUrlPattern, senderUrl)) {
    await fail("Żądanie Przeniesienia z nieznanej strony");
    return;
  }

  const tabs = await queryTabsByUrl(profile.urlPattern);
  if (tabs.length === 0) {
    await fail("Strona docelowa nie jest otwarta");
    return;
  }
  if (tabs.length > 1) {
    await fail("Otwarte jest wiele kart strony docelowej");
    return;
  }

  const targetTab = tabs[0];
  let report: TransferReport;
  const timeout = createTimeout("Strona docelowa nie odpowiada");
  try {
    const response = (await Promise.race([
      sendMessageToTab<{ results: FieldResult[] }>(targetTab.id as number, {
        type: "rx:fill",
        transferId,
        metadata: request.metadata,
        mapping: profile.mapping,
        fields,
      }),
      timeout.promise,
    ])) as { results: FieldResult[] };

    report = buildReport({
      transferId,
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      targetUrl: targetTab.url,
      results: response.results,
      fields,
    });
  } catch (error) {
    report = errorReport({
      transferId,
      timestamp: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      targetUrl: targetTab.url,
      // Chrome's own rejection strings are English; keep user-facing details Polish.
      detail:
        error instanceof TargetTimeoutError
          ? error.message
          : hasMissingReceiver(error)
            ? "Odśwież stronę docelową i spróbuj ponownie."
            : "Nie udało się przenieść danych na stronę docelową. Spróbuj ponownie.",
    });
  } finally {
    timeout.cancel();
  }

  await finish(senderTabId, report);
}

async function finish(senderTabId: number, report: TransferReport): Promise<void> {
  await appendHistory(report);
  try {
    await sendMessageToTab(senderTabId, { type: "rx:transfer-result", report });
  } catch {
    // requesting tab may have navigated away; the report is already in history
  }
}

async function appendHistory(report: TransferReport): Promise<void> {
  const stored = await storageGet(HISTORY_STORAGE_KEY);
  const history = (stored[HISTORY_STORAGE_KEY] as TransferReport[] | undefined) ?? [];
  history.unshift(report);
  await storageSet({ [HISTORY_STORAGE_KEY]: history.slice(0, HISTORY_LIMIT) });
}

class TargetTimeoutError extends Error {}

function createTimeout(message: string): { promise: Promise<never>; cancel: () => void } {
  let timer: ReturnType<typeof setTimeout>;
  const promise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TargetTimeoutError(message)), TARGET_TIMEOUT_MS);
  });
  return { promise, cancel: () => clearTimeout(timer) };
}

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === "rx:transfer-request" && typeof sender.tab?.id === "number") {
    void handleRequest(message as BackgroundRequest, sender.tab.id, sender.tab.url);
  }
  return false;
});
