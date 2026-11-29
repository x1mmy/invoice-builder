function isPhone(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod|Android/i.test(ua)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

function triggerAnchor(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * On a phone, open the share sheet (Mail, Files) in the same tap.
 * On a computer, save the file straight away.
 */
export function savePdfFile(blob: Blob, filename: string): Promise<void> {
  const file = new File([blob], filename, { type: "application/pdf" });
  const nav = typeof navigator === "undefined" ? null : navigator;
  if (
    nav &&
    isPhone() &&
    typeof nav.share === "function" &&
    typeof nav.canShare === "function" &&
    nav.canShare({ files: [file] })
  ) {
    return nav.share({ files: [file], title: filename }).catch((err: unknown) => {
      if (err instanceof DOMException && err.name === "AbortError") return;
      triggerAnchor(blob, filename);
    });
  }
  triggerAnchor(blob, filename);
  return Promise.resolve();
}
