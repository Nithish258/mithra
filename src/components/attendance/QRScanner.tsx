import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { getDoc, doc, updateDoc, arrayUnion, Timestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Camera, CheckCircle, XCircle } from 'lucide-react';

interface QRScannerProps {
  onScanned?: () => void;
}

type ScanStatus = 'idle' | 'scanning' | 'success' | 'error';

const QRScanner: React.FC<QRScannerProps> = ({ onScanned }) => {
  const { userProfile } = useAuth();
  const [status, setStatus] = useState<ScanStatus>('idle');
  const [message, setMessage] = useState('');
  const [started, setStarted] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerDivId = 'qr-scanner-container';

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {}
      scannerRef.current = null;
    }
  };

  const startScanner = async () => {
    setStarted(true);
    setStatus('scanning');
    setMessage('Scanning...');

    try {
      const scanner = new Html5Qrcode(scannerDivId);
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        async (decodedText) => {
          await scanner.stop();
          await handleScanResult(decodedText);
        },
        () => {} // ignore errors during scanning
      );
    } catch (err: any) {
      setStatus('error');
      setMessage(`Camera error: ${err.message || 'Unable to access camera. Ensure HTTPS and camera permissions.'}`);
    }
  };

  const handleScanResult = async (rawData: string) => {
    setStatus('scanning');
    setMessage('Verifying session...');
    try {
      const payload = JSON.parse(rawData);
      const { sessionId, classId, date, sig } = payload;

      // Verify signature
      const expectedSig = btoa(`${sessionId}:${classId}:${date}`);
      if (sig !== expectedSig) {
        setStatus('error');
        setMessage('❌ Invalid QR code. Possible forgery detected.');
        return;
      }

      // Fetch session from Firestore
      const sessionDoc = await getDoc(doc(db, 'qrSessions', sessionId));
      if (!sessionDoc.exists()) {
        setStatus('error');
        setMessage('❌ Session not found.');
        return;
      }

      const sessData = sessionDoc.data();
      const expiresAt: Timestamp = sessData.expiresAt;

      if (!sessData.active || expiresAt.toDate() < new Date()) {
        setStatus('error');
        setMessage('❌ This QR session has expired or is no longer active.');
        return;
      }

      // Check already marked
      if (sessData.markedStudents?.includes(userProfile?.id)) {
        setStatus('error');
        setMessage('⚠️ You have already marked your attendance for this session.');
        return;
      }

      // Mark attendance
      await updateDoc(doc(db, 'qrSessions', sessionId), {
        markedStudents: arrayUnion(userProfile?.id),
      });

      setStatus('success');
      setMessage(`✅ Attendance marked successfully for ${sessData.className}!`);
      onScanned?.();
    } catch (err: any) {
      setStatus('error');
      setMessage(`❌ Failed to process QR: ${err.message || 'Unknown error'}`);
    }
  };

  const reset = async () => {
    await stopScanner();
    setStatus('idle');
    setMessage('');
    setStarted(false);
  };

  return (
    <div className="glass-card p-6 border border-primary-500/20 animate-fade-in">
      <div className="flex items-center gap-2.5 mb-5">
        <div className="w-8 h-8 bg-primary-500/20 rounded-lg flex items-center justify-center">
          <Camera size={18} className="text-primary-400" />
        </div>
        <div>
          <h3 className="text-white font-semibold">Scan QR Code</h3>
          <p className="text-white/40 text-xs">Point your camera at the class QR code</p>
        </div>
      </div>

      {/* Scanner viewport */}
      <div className="mb-4">
        <div
          id={scannerDivId}
          className={`w-full max-w-sm mx-auto rounded-2xl overflow-hidden bg-black/40 ${started && status === 'scanning' ? 'min-h-[300px]' : 'hidden'}`}
        />

        {!started && status !== 'success' && status !== 'error' && (
          <div className="flex flex-col items-center justify-center py-8 gap-4">
            <div className="w-24 h-24 border-4 border-dashed border-white/20 rounded-2xl flex items-center justify-center">
              <Camera size={36} className="text-white/20" />
            </div>
            <p className="text-white/40 text-sm">Camera not started</p>
          </div>
        )}

        {status === 'success' && (
          <div className="flex flex-col items-center gap-3 py-8 animate-fade-in">
            <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center">
              <CheckCircle size={36} className="text-emerald-400" />
            </div>
            <p className="text-emerald-300 font-semibold">{message}</p>
          </div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center gap-3 py-8 animate-fade-in">
            <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center">
              <XCircle size={36} className="text-red-400" />
            </div>
            <p className="text-red-300 text-sm text-center">{message}</p>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-3 justify-center">
        {status !== 'success' && !started && (
          <button onClick={startScanner} className="btn-primary flex items-center gap-2">
            <Camera size={18} />
            Start Camera
          </button>
        )}
        {(status === 'success' || status === 'error' || started) && (
          <button onClick={reset} className="btn-secondary flex items-center gap-2">
            <Camera size={18} />
            {status === 'success' ? 'Scan Another' : 'Reset'}
          </button>
        )}
      </div>

      <p className="text-white/20 text-xs text-center mt-4">
        Requires camera permission and HTTPS for QR scanning.
      </p>
    </div>
  );
};

export default QRScanner;
