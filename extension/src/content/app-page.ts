import { sendMessageToRuntime } from "../shared/chrome-api";
import { errorReport } from "../core/report-builder";
import { hasMissingReceiver, isExtensionContextInvalidated } from "../shared/messaging-errors";
import {
  TRANSFER_CHANNEL,
  TRANSFER_CONTRACT_VERSION,
  isTransferRequest,
  type TransferRequestMessage,
  type TransferResultMessage,
} from "../shared/contract";
import type { TransferReport } from "../shared/report";

/**
 * App-page content script: bridges the versioned window.postMessage contract
 * (ADR-0002) to the extension background, and posts the Transfer Report back
 * to the app page as a transfer-result.
 */

function postTransferResult(report: TransferReport): void {
  const response: TransferResultMessage = {
    channel: TRANSFER_CHANNEL,
    version: TRANSFER_CONTRACT_VERSION,
    type: "transfer-result",
    transferId: report.transferId,
    report,
  };
  window.postMessage(response, window.location.origin);
}

async function relayRequest(request: TransferRequestMessage): Promise<void> {
  try {
    await sendMessageToRuntime({
      type: "rx:transfer-request",
      version: request.version,
      transferId: request.transferId,
      metadata: request.metadata,
      fields: request.fields,
    });
  } catch (error) {
    // Both synchronous throws and rejected promises occur when the extension
    // was reloaded while this content script stayed in the page. Answer on the
    // contract channel so the app resets pending state without waiting for the
    // watchdog (ADR-0002).
    const extensionUnavailable =
      isExtensionContextInvalidated(error) || hasMissingReceiver(error);
    postTransferResult(
      errorReport({
        transferId: request.transferId,
        timestamp: new Date().toISOString(),
        durationMs: 0,
        detail: extensionUnavailable
          ? "Rozszerzenie zostało przeładowane. Odśwież stronę źródłową i spróbuj ponownie."
          : "Nie udało się przekazać żądania Transfer do rozszerzenia. Spróbuj ponownie.",
      }),
    );
  }
}

window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  if (!isTransferRequest(event.data)) return;

  void relayRequest(event.data);
});

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "rx:transfer-result") {
    postTransferResult(message.report as TransferReport);
  }
  return false;
});
