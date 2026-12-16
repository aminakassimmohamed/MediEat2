import { useEffect, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";

// Camera QR scanner for the staff tablet (needs HTTPS and camera permission). The QR contains only the order number.
export default function QrScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const ref = useRef<Html5Qrcode | null>(null);
  useEffect(() => {
    const s = new Html5Qrcode("qr-reader");
    ref.current = s;
    s.start({ facingMode: "environment" }, { fps: 10, qrbox: 220 }, (text) => { onCode(text); }, () => {}).catch(() => onClose());
    return () => { s.isScanning ? s.stop().then(() => s.clear()).catch(() => {}) : s.clear(); };
  }, []);
  return <div><div id="qr-reader" className="mx-auto w-full max-w-xs overflow-hidden rounded-lg" /><button className="btn-light mt-2 w-full" onClick={onClose}>Close camera</button></div>;
}
