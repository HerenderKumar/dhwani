/**
 * Scans a payee's UPI QR code once, to save their UPI ID on the contact.
 * Uses the camera and the browser's BarcodeDetector (Chrome on Android).
 * Nothing is sent anywhere; the video never leaves the phone.
 */

import { useEffect, useRef, useState } from "react";
import { parseUpiQr } from "../dialogue/upi";

interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}

export function QrScanner({ onFound, onClose }: { onFound: (upiId: string, name?: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("UPI QR code ko camera ke saamne rakhiye");

  useEffect(() => {
    let stream: MediaStream | undefined;
    let stopped = false;
    let timer: number | undefined;
    const Ctor = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const detector = new Ctor({ formats: ["qr_code"] });

    const scan = async () => {
      if (stopped || !videoRef.current) return;
      try {
        const codes = await detector.detect(videoRef.current);
        for (const code of codes) {
          const found = parseUpiQr(code.rawValue);
          if (found) {
            onFound(found.upiId, found.name);
            return;
          }
          setMessage("Yeh UPI QR code nahi hai");
        }
      } catch {
        // the video isn't ready yet
      }
      timer = window.setTimeout(scan, 300);
    };

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => {
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          void videoRef.current.play();
        }
        scan();
      })
      .catch(() => setMessage("Camera nahi khula. UPI ID haath se likhiye."));

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onFound]);

  return (
    <div className="fullscreen scanner" role="dialog" aria-label="Scan a UPI QR code">
      <video ref={videoRef} className="scanner-video" playsInline muted />
      <p>{message}</p>
      <button className="btn btn-secondary" onClick={onClose}>
        Cancel
      </button>
    </div>
  );
}
