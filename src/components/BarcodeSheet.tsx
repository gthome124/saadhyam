import { useEffect, useRef, useState } from 'preact/hooks';
import { lookupBarcode, validBarcode, type Product } from '../online/off';
import { OnlineError } from '../online/common';

interface Props {
  onProduct: (p: Product) => void;
  onCancel: () => void;
}

/** Scans a barcode with the camera (ZXing) or takes it typed in, then looks it up in Open Food Facts. */
export function BarcodeSheet({ onProduct, onCancel }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [code, setCode] = useState('');
  const [status, setStatus] = useState('Starting camera…');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function lookup(c: string) {
    setError('');
    setBusy(true);
    setStatus(`Looking up ${c}…`);
    try {
      onProduct(await lookupBarcode(c));
    } catch (e) {
      setError(e instanceof OnlineError ? e.message : 'Lookup failed.');
      setStatus('');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let stop: (() => void) | undefined;
    let done = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('Camera not available here. Type the number under the barcode.');
        return;
      }
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: 'environment' } },
          video.current!,
          (result, _err, ctl) => {
            if (result && !done) {
              const text = result.getText();
              if (validBarcode(text)) {
                done = true;
                ctl.stop();
                setCode(text);
                void lookup(text);
              }
            }
          },
        );
        stop = () => controls.stop();
        if (done) stop();
        setStatus('Point the camera at the barcode.');
      } catch {
        setStatus('');
        setError('Camera permission was denied or no camera was found. Type the number under the barcode instead.');
      }
    })();
    return () => {
      done = true;
      stop?.();
    };
  }, []);

  return (
    <div class="sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Scan barcode">
        <h2>Scan barcode</h2>
        <video ref={video} class="scanner" playsInline muted autoPlay aria-label="Camera preview" />
        {status && <p class="small muted" role="status">{status}</p>}
        <div class="row">
          <input class="grow" inputMode="numeric" aria-label="Barcode number" placeholder="Or type the barcode number" value={code}
            onInput={(e) => setCode((e.target as HTMLInputElement).value.replace(/\D/g, ''))}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (validBarcode(code)) void lookup(code); } }} />
          <button type="button" class="primary" disabled={busy || !validBarcode(code)} onClick={() => lookup(code)}>Look up</button>
        </div>
        {error && <p class="bad small" role="alert">{error}</p>}
        <p class="small muted">Product data from Open Food Facts (openfoodfacts.org). Only the barcode number is sent.</p>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
