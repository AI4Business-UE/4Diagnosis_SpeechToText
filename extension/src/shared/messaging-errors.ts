function getErrorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "";
}

export function isExtensionContextInvalidated(error: unknown): boolean {
  return /extension context invalidated/i.test(getErrorMessage(error));
}

export function hasMissingReceiver(error: unknown): boolean {
  const message = getErrorMessage(error);
  return /receiving end does not exist/i.test(message) || /could not establish connection/i.test(message);
}
