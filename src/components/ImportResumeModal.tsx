/**
 * ImportResumeModal.tsx — AI-Powered Resume Import Modal
 *
 * A modal dialog that allows authenticated users to upload an existing resume
 * (PDF, JPG, or PNG) and have it automatically parsed by Google Gemini AI
 * into structured data that populates a new resume profile.
 *
 * Parsing: POST /api/parse-resume (server's GEMINI_API_KEY; 412 when none is configured,
 * no client-side fallback).
 *
 * AI-import quota (src/utils/aiQuota.ts):
 * - 5 imports per account in a 24-hour window that starts at the first import; admins exempt
 * - On open the modal reads GET /api/ai-quota; once a window is running it shows the imports
 *   left and a countdown, and disables upload when none are left (also after a 429)
 *
 * File Constraints: Max 3MB, PDF/JPG/PNG only
 *
 * Props:
 * - isOpen: boolean — controls modal visibility
 * - onClose: () => void — called when modal should close
 * - onImport: (data) => void — called with parsed resume data on success
 *
 * Depends on: AuthContext, firebase.ts
 */
import React, { useState, useRef, useEffect, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'motion/react';
import { Upload, X, FileText, Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { auth } from '../lib/firebase';
import { useFocusTrap } from '../hooks/useFocusTrap';


// What GET /api/ai-quota says (admins get { unlimited: true }, which is not stored).
interface AiQuota {
  remaining: number;
  limit: number;
  resetAt: number | null;
}

// 2h 5m 7s → "02:05:07"
const formatCountdown = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
};

interface ImportResumeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (data: any) => void;
}

export const ImportResumeModal: React.FC<ImportResumeModalProps> = ({ isOpen, onClose, onImport }) => {
  const { t } = useTranslation();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(panelRef, isOpen);
  const [isUploading, setIsUploading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();
  const [quota, setQuota] = useState<AiQuota | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Ask for the quota each time the modal opens. If that fails, show nothing: the server still enforces it.
  useEffect(() => {
    if (!isOpen || !user) return;
    let cancelled = false;
    (async () => {
      try {
        const idToken = await auth.currentUser?.getIdToken();
        if (!idToken) return;
        const response = await fetch('/api/ai-quota', { headers: { Authorization: `Bearer ${idToken}` } });
        const data = response.ok ? await response.json() : null;
        if (!cancelled && typeof data?.remaining === 'number') {
          setNow(Date.now());
          setQuota(data);
        }
      } catch (err) {
        console.warn('Could not read the AI-import quota:', err);
      }
    })();
    return () => { cancelled = true; };
  }, [isOpen, user]);

  // While a window is running, tick each time the displayed second changes (first tick lined up with it, then every 1s).
  useEffect(() => {
    if (!quota?.resetAt) return;
    const resetAt = quota.resetAt;
    // When the window ends the quota is full again: drop it (the line disappears, upload is enabled).
    const tick = () => (Date.now() >= resetAt ? setQuota(null) : setNow(Date.now()));
    let interval: ReturnType<typeof setInterval> | undefined;
    const timeout = setTimeout(() => {
      tick();
      interval = setInterval(tick, 1000);
    }, (resetAt - Date.now()) % 1000 || 1000);
    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, [quota?.resetAt]);

  useEffect(() => {
    if (!isOpen || isUploading) return; // same rule as the backdrop
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [isOpen, isUploading, onClose]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isUploading) {
      interval = setInterval(() => {
        setLoadingStep(prev => (prev + 1) % 4);
      }, 3500);
    }
    return () => clearInterval(interval);
  }, [isUploading]);

  const usedUp = quota?.resetAt != null && quota.remaining === 0;
  const uploadDisabled = isUploading || usedUp;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;

    // Validate size (max 3MB for Vercel Free Tier compatibility)
    if (file.size > 3 * 1024 * 1024) {
      setError(t('importModal.errors.fileTooLarge'));
      return;
    }

    // Validate type
    const validTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!validTypes.includes(file.type)) {
      setError(t('importModal.errors.invalidType'));
      return;
    }

    try {
      setIsUploading(true);
      setError(null);

      if (!user) {
        throw new Error(t('importModal.errors.notLoggedIn'));
      }

      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        throw new Error(t('importModal.errors.authFailed'));
      }

      // Convert file to Base64
      const reader = new FileReader();
      reader.readAsDataURL(file);
      await new Promise<void>((resolve, reject) => {
        reader.onload = () => resolve();
        reader.onerror = () => reject(new Error(t('importModal.errors.readFailed')));
      });

      const base64String = reader.result as string;
      const base64Data = base64String.split(',')[1]; // Remove data URL prefix

      let parsedData = null;

      try {
        // Step 1: Try secure backend parsing (For Vercel Production)
        const response = await fetch('/api/parse-resume', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({
            fileType: file.type,
            base64Data: base64Data
          })
        });

        if (response.status === 412) {
          // The backend specifically told us it has no Gemini key
          throw new Error("SERVER_UNAVAILABLE_OR_NO_KEY");
        } 
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          if (response.status === 429 && errorData.error === 'AI_IMPORT_LIMIT') {
            // No window end means the server has no quota store (fails closed in production).
            if (typeof errorData.resetAt !== 'number') throw new Error(t('importModal.errors.serverUnavailable'));
            setNow(Date.now());
            setQuota(errorData);
            return;
          }
          throw new Error(errorData.error || `${t('common.error')}: ${response.status}`);
        }

        parsedData = await response.json();
      } catch (backendError: any) {
        if (backendError.message !== "SERVER_UNAVAILABLE_OR_NO_KEY") {
          throw backendError; // Stop if it's a real server error (like 500 or 400)
        }

        console.warn('Server-side parsing unavailable (412). No client-side fallback configured.');
        throw new Error(t('importModal.errors.serverUnavailable'), { cause: backendError });
      }

      onImport(parsedData);
      onClose();
    } catch (err: any) {
      console.error("Upload Error:", err);
      const errorStr = err.message || '';
      if (errorStr.includes('429')) {
        setError(t('importModal.errors.rateLimit', '目前解析人數過多，請稍後再試'));
      } else if (errorStr === 'UNREADABLE_FILE') {
        setError(t('importModal.errors.unreadableFile'));
      } else if (errorStr.includes('Failed to parse resume') || errorStr.includes('500') || errorStr.includes('504')) {
        setError(t('importModal.errors.aiFailed'));
      } else {
        setError(errorStr || t('importModal.errors.unexpected'));
      }
    } finally {
      setIsUploading(false);
      // Reset input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <React.Fragment>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100]"
            onClick={() => !isUploading && onClose()}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white rounded-2xl shadow-xl z-[101] overflow-hidden border border-[#eceae4]"
          >
            <div className="p-6 border-b border-[#eceae4] flex items-center justify-between">
              <h2 id={titleId} className="text-xl font-semibold text-[#1c1c1c] flex items-center gap-2">
                <FileText className="w-5 h-5 text-accent" />
                {t('importModal.title')}
              </h2>
              <button 
                onClick={onClose}
                disabled={isUploading}
                className="p-2 text-[#5f5f5d] hover:text-[#1c1c1c] rounded-full hover:bg-black/5 transition-colors disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6">
              <p className="text-[#5f5f5d] mb-6 text-sm text-center">
                {t('importModal.subtitle')}
              </p>

              {quota?.resetAt && (
                <p className="mb-6 text-sm text-center text-[#1c1c1c]">
                  {usedUp
                    ? t('importModal.quota.exhausted', { limit: quota.limit, time: formatCountdown(quota.resetAt - now) })
                    : t('importModal.quota.remaining', { remaining: quota.remaining, limit: quota.limit, time: formatCountdown(quota.resetAt - now) })}
                </p>
              )}

              {error && (
                <div className="mb-6 p-4 bg-red-500/10 rounded-xl flex border border-red-500/20 text-red-400 gap-3 items-start">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <p className="text-sm font-medium">{error}</p>
                </div>
              )}

              <div 
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
                  uploadDisabled ? 'border-[#eceae4] bg-black/5' : 'border-[#eceae4] bg-white hover:bg-black/5 hover:border-[#1c1c1c]/20 cursor-pointer '
                }`}
                onClick={() => !uploadDisabled && fileInputRef.current?.click()}
                // preventDefault on both events: otherwise the browser opens the dropped file itself
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!uploadDisabled) handleFile(e.dataTransfer.files[0]);
                }}
              >
                {isUploading ? (
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-8 h-8 text-accent animate-spin" />
                    <p className="text-sm font-medium text-[#1c1c1c] transition-opacity duration-300">
                      {loadingStep === 0 && t('importModal.loading.step0', '正在上傳文件...')}
                      {loadingStep === 1 && t('importModal.loading.step1', 'AI 正在萃取工作經歷...')}
                      {loadingStep === 2 && t('importModal.loading.step2', '正在分析技能與學歷...')}
                      {loadingStep === 3 && t('importModal.loading.step3', '最後排版中，請稍候...')}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-12 h-12 bg-[#eceae4]/50 rounded-full flex items-center justify-center shadow-sm mb-2 text-accent">
                      <Upload className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-medium text-[#1c1c1c]">{t('importModal.dropzoneText')}</p>
                    <p className="text-xs text-[#5f5f5d]">{t('importModal.supportedFormats')}</p>
                  </div>
                )}
                
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept=".pdf,image/png,image/jpeg" 
                  disabled={usedUp}
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
              </div>

              <div className="mt-6 p-4 bg-accent/10 rounded-lg border border-accent/20 flex gap-2 w-full items-start">
                  <AlertCircle className="w-4 h-4 text-accent mt-0.5 shrink-0" />
                  <p className="text-xs text-[#5f5f5d] leading-relaxed">
                    {t('importModal.privacyNotice')}
                  </p>
              </div>
            </div>
          </motion.div>
        </React.Fragment>
      )}
    </AnimatePresence>
  );
};
