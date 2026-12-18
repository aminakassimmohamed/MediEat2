import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

// The code is always verified by the server before an order is collected.
export default function QrScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const scanner = useRef<Html5Qrcode | null>(null);
  const pending = useRef<Promise<unknown> | null>(null);
  const active = useRef(true);
  const sent = useRef(false);
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    active.current = true;
    sent.current = false;
    scanner.current = null;
    return () => {
      active.current = false;
      const instance = scanner.current;
      if (!instance) return;
      const cleanup = async () => {
        try { await pending.current; } catch {}
        try { if (instance.isScanning) await instance.stop(); instance.clear(); } catch {}
      };
      void cleanup();
    };
  }, []);

  function deliver(code: string) {
    if (!active.current || sent.current) return;
    sent.current = true;
    onCode(code);
  }

  async function start() {
    if (busy || camera) return;
    const s = scanner.current ?? (scanner.current = new Html5Qrcode("qr-reader"));
    setBusy(true); setError("");
    try {
      const task = s.start({ facingMode: "environment" }, { fps: 10, qrbox: 220 }, deliver, () => {});
      pending.current = task;
      await task;
      if (active.current) setCamera(true);
    } catch {
      if (active.current) setError("Camera unavailable. Upload a QR image or enter the order number.");
    } finally {
      if (active.current) setBusy(false);
    }
  }

  async function scanFile(file: File) {
    if (busy) return;
    const s = scanner.current ?? (scanner.current = new Html5Qrcode("qr-reader"));
    setBusy(true); setError("");
    const task = async () => {
      if (s.isScanning) await s.stop();
      if (active.current) setCamera(false);
      const code = await s.scanFile(file, true);
      deliver(code);
    };
    try { pending.current = task(); await pending.current; }
    catch { if (active.current) setError("Could not read the QR code. Try another image or type the order number."); }
    finally { if (active.current) setBusy(false); }
  }

  return <div className="space-y-2">
    <div id="qr-reader" className="mx-auto w-full max-w-xs overflow-hidden rounded-lg" />
    {!camera && <button type="button" disabled={busy} className="btn-light w-full" onClick={start}>{busy ? "Please wait…" : "Start camera"}</button>}
    <label className="block text-sm">Upload a QR image<input className="input" type="file" accept="image/*" disabled={busy} onChange={e => { const file = e.target.files?.[0]; if (file) void scanFile(file); e.target.value = ""; }} /></label>
    {error && <p role="alert">{error}</p>}
    <button type="button" className="btn-light w-full" onClick={onClose}>Close scanner</button>
  </div>;
}
