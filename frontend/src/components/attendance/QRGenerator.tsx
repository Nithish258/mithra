import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { addDoc, collection, serverTimestamp, Timestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { QrCode, RefreshCw, Clock, CheckCircle } from 'lucide-react';

interface QRGeneratorProps {
  classId: string;
  className: string;
}

const QRGenerator: React.FC<QRGeneratorProps> = ({ classId, className }) => {
  const [sessionId, setSessionId] = useState<string>('');
  const [qrData, setQrData] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [expired, setExpired] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);
  const [validity, setValidity] = useState(10); // minutes

  useEffect(() => {
    if (!expiresAt) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0) {
        setExpired(true);
        clearInterval(interval);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  const generateSession = async () => {
    setGenerating(true);
    setExpired(false);
    try {
      const now = new Date();
      const expires = new Date(now.getTime() + validity * 60 * 1000);
      const today = now.toISOString().split('T')[0];

      const docRef = await addDoc(collection(db, 'qrSessions'), {
        classId,
        className,
        date: today,
        generatedAt: serverTimestamp(),
        expiresAt: Timestamp.fromDate(expires),
        markedStudents: [],
        active: true,
      });

      const payload = JSON.stringify({
        sessionId: docRef.id,
        classId,
        date: today,
        sig: btoa(`${docRef.id}:${classId}:${today}`),
      });

      setSessionId(docRef.id);
      setQrData(payload);
      setExpiresAt(expires);
      setTimeLeft(validity * 60);
    } catch (err) {
      console.error('Error generating QR session:', err);
    } finally {
      setGenerating(false);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const progress = expiresAt
    ? Math.max(0, (timeLeft / (validity * 60)) * 100)
    : 0;

  return (
    <div className="glass-card p-6 border border-primary-500/20 animate-fade-in">
      <div className="flex items-center gap-2.5 mb-5">
        <div className="w-8 h-8 bg-primary-500/20 rounded-lg flex items-center justify-center">
          <QrCode size={18} className="text-primary-400" />
        </div>
        <div>
          <h3 className="text-white font-semibold">QR Attendance Session</h3>
          <p className="text-white/40 text-xs">{className}</p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-center">
        {/* QR Code Display */}
        <div className="flex-shrink-0">
          {qrData && !expired ? (
            <div className="bg-white p-4 rounded-2xl inline-block shadow-glow">
              <QRCodeSVG
                value={qrData}
                size={200}
                bgColor="#ffffff"
                fgColor="#1e1b4b"
                level="M"
              />
            </div>
          ) : (
            <div className="w-[232px] h-[232px] bg-white/5 border-2 border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center gap-3">
              <QrCode size={48} className="text-white/20" />
              <p className="text-white/30 text-sm">{expired ? 'Session expired' : 'No active session'}</p>
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex-1 space-y-4">
          {/* Timer */}
          {qrData && (
            <div className="bg-white/5 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-sm text-white/60">
                  <Clock size={14} />
                  {expired ? (
                    <span className="text-red-400 font-semibold">Session Expired</span>
                  ) : (
                    <span>Expires in <strong className="text-white">{formatTime(timeLeft)}</strong></span>
                  )}
                </div>
                {!expired && (
                  <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                    <CheckCircle size={12} />
                    Active
                  </div>
                )}
              </div>
              <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-1000 ${expired ? 'bg-red-500' : progress > 30 ? 'bg-primary-500' : 'bg-amber-500'}`}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Session ID display */}
          {sessionId && (
            <div className="bg-white/5 rounded-xl p-3">
              <p className="text-white/40 text-xs mb-1">Session ID</p>
              <p className="text-white/70 font-mono text-xs break-all">{sessionId}</p>
            </div>
          )}

          {/* Validity selector */}
          <div>
            <label className="text-white/40 text-xs mb-1.5 block">Session Validity</label>
            <div className="flex gap-2">
              {[5, 10, 15, 30].map((min) => (
                <button
                  key={min}
                  onClick={() => setValidity(min)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                    validity === min
                      ? 'bg-primary-500/80 text-white'
                      : 'bg-white/5 text-white/50 hover:bg-white/10'
                  }`}
                >
                  {min}m
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={generateSession}
            disabled={generating}
            className="btn-primary flex items-center gap-2 w-full justify-center"
          >
            {generating ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <RefreshCw size={18} />
            )}
            {qrData ? 'Regenerate QR' : 'Generate QR Session'}
          </button>

          <p className="text-white/30 text-xs">
            Students can scan this QR code to mark their attendance automatically.
          </p>
        </div>
      </div>
    </div>
  );
};

export default QRGenerator;
