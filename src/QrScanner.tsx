import { useEffect, useRef, useState } from 'react';
import { Camera, LoaderCircle, X } from 'lucide-react';
import { parseQrYear } from './catalog';

type Props = { years: number[]; onYear: (year: number) => void; onClose: () => void };

export default function QrScanner({ years, onYear, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onYearRef = useRef(onYear);
  const [message, setMessage] = useState('Aponte a câmera para um QR Code com o ano.');
  const [starting, setStarting] = useState(true);
  onYearRef.current = onYear;

  useEffect(() => { closeRef.current?.focus(); }, []);

  useEffect(() => {
    let disposed = false;
    let handled = false;
    let stop: (() => void) | undefined;

    async function start() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setStarting(false);
        setMessage('A câmera precisa de um navegador com HTTPS e acesso à câmera.');
        return;
      }
      try {
        const { BrowserQRCodeReader } = await import('@zxing/browser');
        if (disposed || !videoRef.current) return;
        const reader = new BrowserQRCodeReader();
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' } }, audio: false },
          videoRef.current,
          result => {
            if (!result || handled || disposed) return;
            const year = parseQrYear(result.getText());
            if (year === undefined) {
              setMessage('QR Code inválido. Ele deve conter somente o ano, por exemplo 1984.');
            } else if (!years.includes(year)) {
              setMessage(`O ano ${year} não tem músicas neste catálogo.`);
            } else {
              handled = true;
              setMessage(`Ano ${year} encontrado. Abrindo Spotify…`);
              onYearRef.current(year);
            }
          },
        );
        if (disposed || handled) controls.stop();
        else { stop = () => { controls.stop(); }; setStarting(false); }
      } catch (error) {
        if (disposed) return;
        setStarting(false);
        const name = (error as { name?: string }).name;
        setMessage(name === 'NotAllowedError' || name === 'PermissionDeniedError'
          ? 'Permita o acesso à câmera nas configurações do navegador e tente novamente.'
          : name === 'NotFoundError' || name === 'DevicesNotFoundError'
            ? 'Nenhuma câmera foi encontrada neste dispositivo.'
            : 'Não foi possível iniciar a câmera. Confira as permissões e tente novamente.');
      }
    }

    void start();
    return () => { disposed = true; stop?.(); };
  }, [years]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) { if (event.key === 'Escape') onClose(); }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return <div className="qr-overlay" role="dialog" aria-modal="true" aria-label="Ler QR Code do ano">
    <div className="qr-dialog">
      <div className="qr-dialog-heading"><span><Camera size={21}/> Ler QR Code</span><button ref={closeRef} type="button" onClick={onClose} aria-label="Fechar câmera"><X size={22}/></button></div>
      <div className="qr-video-wrap"><video ref={videoRef} autoPlay muted playsInline aria-label="Imagem da câmera"/><div className="qr-target" aria-hidden="true"/>{starting && <LoaderCircle className="qr-loading spin" size={28}/>}</div>
      <p className="qr-message" role="status">{message}</p>
      <button type="button" className="secondary full" onClick={onClose}>Cancelar leitura</button>
    </div>
  </div>;
}
