import React, { useEffect, useState, useCallback } from 'react';
import QRCode from 'qrcode';
import { Smartphone, Users, Wifi, Globe, X, Check, Copy, Play, Loader2, ShieldCheck, UserCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { PlayerInfo } from '../types';

interface JoinGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  teamAName: string;
  teamBName: string;
  registeredPlayers?: PlayerInfo[];
}

export const JoinGameModal: React.FC<JoinGameModalProps> = ({
  isOpen,
  onClose,
  teamAName,
  teamBName,
  registeredPlayers = [],
}) => {
  const [activeTab, setActiveTab] = useState<'local' | 'online'>('local');
  const [onlineUrl, setOnlineUrl] = useState<string | null>(null);
  const [tunnelStatus, setTunnelStatus] = useState<string>('connecting');
  const [localUrl, setLocalUrl] = useState<string>('');
  const [localUrls, setLocalUrls] = useState<{ name: string; ip: string; url: string }[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Restart cloud tunnel if needed
  const handleRefreshTunnel = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setOnlineUrl(null);
    setTunnelStatus('connecting');
    if (activeTab === 'online') {
      setQrDataUrl('');
      setIsLoading(true);
    }
    try {
      if (window.electronAPI?.restartTunnel) {
        await window.electronAPI.restartTunnel();
      }
    } catch (err) {
      console.error('Failed to restart tunnel:', err);
    } finally {
      setTimeout(() => setIsRefreshing(false), 2500);
    }
  };

  // Generate QR code for target URL (strictly forbids localhost / loopback)
  const generateQr = useCallback(async (url: string | null) => {
    if (!url || url.includes('localhost') || url.includes('127.0.0.1')) {
      setQrDataUrl('');
      setIsLoading(false);
      return;
    }
    try {
      setIsLoading(true);
      const dataUrl = await QRCode.toDataURL(url, {
        width: 320,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      });
      setQrDataUrl(dataUrl);
    } catch (err) {
      console.error('Failed to generate QR:', err);
      setQrDataUrl('');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Server Info & Online Tunnel synchronization
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    let pollInterval: any = null;
    let pollCount = 0;

    async function fetchServerInfo() {
      try {
        if (window.electronAPI?.getServerInfo) {
          const info = await window.electronAPI.getServerInfo();
          if (isMounted && info) {
            if (Array.isArray(info.localUrls) && info.localUrls.length > 0) {
              setLocalUrls(info.localUrls);
            }

            // Find real LAN IP (never localhost)
            let detectedLocal = '';
            if (info.localUrl && !info.localUrl.includes('localhost') && !info.localUrl.includes('127.0.0.1')) {
              detectedLocal = info.localUrl;
            } else if (info.ip && info.ip !== '127.0.0.1') {
              detectedLocal = `http://${info.ip}:${info.port || 3000}`;
            }

            const effectiveLocal =
              (localUrl && info.localUrls?.some(item => item.url === localUrl))
                ? localUrl
                : detectedLocal;

            if (effectiveLocal) {
              setLocalUrl(effectiveLocal);
            }

            if (info.tunnelStatus) {
              setTunnelStatus(info.tunnelStatus);
            }

            if (info.onlineUrl) {
              setOnlineUrl(info.onlineUrl);
            } else {
              setOnlineUrl(null);
            }

            // Always generate QR for whichever tab is active!
            if (activeTab === 'online') {
              if (info.onlineUrl) {
                await generateQr(info.onlineUrl);
                if (pollInterval) clearInterval(pollInterval);
                return true;
              } else {
                setQrDataUrl('');
                setIsLoading(info.tunnelStatus !== 'error');
              }
            } else if (activeTab === 'local') {
              if (effectiveLocal) {
                await generateQr(effectiveLocal);
              } else {
                setQrDataUrl('');
                setIsLoading(false);
              }
              if (info.onlineUrl && pollInterval) {
                clearInterval(pollInterval);
                return true;
              }
            }
          }
        }
      } catch (err) {
        console.error('Error fetching server info:', err);
      }
      return false;
    }

    // Initial fetch
    fetchServerInfo();

    // Poll every 1.5 seconds while waiting for verified Cloudflare tunnel (up to 40 tries = ~60s)
    pollInterval = setInterval(async () => {
      pollCount++;
      const gotOnline = await fetchServerInfo();
      if (gotOnline || pollCount > 40) {
        if (pollInterval) clearInterval(pollInterval);
      }
    }, 1500);

    // Realtime IPC push event from main process when online tunnel is verified or reset
    const cleanup = window.electronAPI?.onOnlineUrlReady?.((newOnlineUrl: string | null) => {
      if (!isMounted) return;
      if (newOnlineUrl) {
        setOnlineUrl(newOnlineUrl);
        setTunnelStatus('ready');
        if (activeTab === 'online') {
          generateQr(newOnlineUrl);
        }
        if (pollInterval) clearInterval(pollInterval);
      } else {
        setOnlineUrl(null);
        setTunnelStatus('connecting');
        if (activeTab === 'online') {
          setQrDataUrl('');
          setIsLoading(true);
        }
      }
    });

    return () => {
      isMounted = false;
      if (pollInterval) clearInterval(pollInterval);
      if (cleanup) cleanup();
    };
  }, [isOpen, activeTab, localUrl, generateQr]);

  // Handle Tab Switch
  const handleSwitchTab = (tab: 'online' | 'local') => {
    setActiveTab(tab);
    if (tab === 'online') {
      if (onlineUrl) {
        generateQr(onlineUrl);
      } else {
        setQrDataUrl('');
        setIsLoading(true);
        if (tunnelStatus === 'error' && window.electronAPI?.restartTunnel) {
          setTunnelStatus('connecting');
          window.electronAPI.restartTunnel().catch(() => {});
        }
      }
    } else {
      if (localUrl && !localUrl.includes('localhost') && !localUrl.includes('127.0.0.1')) {
        generateQr(localUrl);
      } else {
        setQrDataUrl('');
        setIsLoading(false);
      }
    }
  };

  const handleSelectLocalUrl = (url: string) => {
    setLocalUrl(url);
    if (activeTab === 'local') {
      generateQr(url);
    }
  };

  const currentDisplayUrl = activeTab === 'online' 
    ? (onlineUrl || (tunnelStatus === 'verifying'
        ? 'جاري التحقق من جاهزية الرابط السحابي... ⏳'
        : tunnelStatus === 'error'
          ? 'تعذر إنشاء الرابط السحابي (تحقق من الإنترنت)'
          : 'جاري إنشاء الرابط السحابي... (ثوانٍ معدودة ⏳)'))
    : (localUrl || 'جاري تحديد عنوان IP المحلي...');

  const handleCopyLink = () => {
    if (currentDisplayUrl && currentDisplayUrl.startsWith('http')) {
      navigator.clipboard.writeText(currentDisplayUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!isOpen) return null;

  const teamAPlayers = registeredPlayers.filter((p) => p.teamId === 'teamA');
  const teamBPlayers = registeredPlayers.filter((p) => p.teamId === 'teamB');
  const audiencePlayers = registeredPlayers.filter((p) => p.teamId === 'audience');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-fadeIn overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-gradient-to-b from-slate-900 via-game-navy to-slate-950 rounded-3xl border-2 border-amber-500/50 shadow-2xl p-4 sm:p-5 text-right select-none overflow-hidden my-auto max-h-[95vh] flex flex-col justify-between">
        
        {/* Glow corner decorations */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 left-4 p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors z-10"
          title="إغلاق والبدء"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center mb-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-black mb-1.5 animate-pulse">
            <Globe className="w-4 h-4 text-emerald-400" />
            <span>نظام الباركود وتسجيل المتسابقين أونلاين عبر الأجهزة الذكية</span>
          </div>
          <h2 className="text-lg md:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-300">
            امسح الباركود، سجّل اسمك، واختر فريقك
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            يقوم المتسابق بمسح الرمز بالجوال أو الآيباد، وكتابة اسمه، واختيار فريقه للانضمام المباشر
          </p>
        </div>

        {/* Connection Type Tabs (Local Wi-Fi vs Online) */}
        <div className="flex items-center justify-center gap-2 mb-3 bg-slate-950/60 p-1.5 rounded-xl border border-slate-800 max-w-md mx-auto w-full">
          <button
            onClick={() => handleSwitchTab('local')}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'local'
                ? 'bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-md shadow-sky-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Wifi className="w-3.5 h-3.5 text-sky-200" />
            <span>الشبكة المحلية (الواي فاي / الهوتسبوت) ⚡</span>
          </button>

          <button
            onClick={() => handleSwitchTab('online')}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'online'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-emerald-300" />
            <span>الرابط الأونلاين (سحابي)</span>
            {onlineUrl && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping ml-1" />}
          </button>
        </div>

        {/* Main Content: QR Code & Live Registration Roster */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center my-1 overflow-y-auto max-h-[50vh] pr-1 custom-scrollbar">
          
          {/* QR Code Presentation Box */}
          <div className="flex flex-col items-center justify-center p-3 bg-slate-950/70 rounded-2xl border border-amber-500/30 shadow-inner">
            <div className="p-2 bg-white rounded-2xl shadow-lg border-2 border-amber-400 mb-2 transition-transform hover:scale-105 duration-300">
              {isLoading ? (
                <div className="w-[170px] h-[170px] flex flex-col items-center justify-center text-slate-700 text-xs font-bold gap-2 text-center px-2">
                  <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
                  <span>
                    {activeTab === 'online' && tunnelStatus === 'verifying'
                      ? 'جاري التحقق من تفعيل الرابط للجوال...'
                      : 'جاري تجهيز الباركود...'}
                  </span>
                </div>
              ) : qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR Code للانضمام"
                  className="w-[170px] h-[170px] object-contain rounded-lg block"
                />
              ) : (
                <div className="w-[170px] h-[170px] flex flex-col items-center justify-center text-slate-700 text-[11px] font-bold p-2 text-center gap-2">
                  <Wifi className="w-8 h-8 text-amber-500" />
                  <span>
                    {activeTab === 'online'
                      ? 'تعذر تفعيل الرابط السحابي؛ تأكد من الإنترنت أو استخدم الشبكة المحلية'
                      : 'تأكد من اتصال الجهاز بالواي فاي أو نقطة الاتصال'}
                  </span>
                  {activeTab === 'online' && (
                    <button
                      onClick={() => handleSwitchTab('local')}
                      className="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-[10px] font-black hover:bg-sky-500 transition-colors"
                    >
                      التبديل للشبكة المحلية ⚡
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Multiple local interfaces switcher (if PC has both Ethernet and Wi-Fi / Hotspot) */}
            {activeTab === 'local' && localUrls.length > 1 && (
              <div className="flex flex-wrap items-center justify-center gap-1 mb-2">
                {localUrls.map((cand) => (
                  <button
                    key={cand.ip}
                    onClick={() => handleSelectLocalUrl(cand.url)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${
                      localUrl === cand.url
                        ? 'bg-sky-500/30 text-sky-200 border-sky-400'
                        : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                    }`}
                    title={cand.name}
                  >
                    {cand.ip}
                  </button>
                ))}
              </div>
            )}

            {/* Status explanation pill */}
            <div className="mb-2 text-center">
              {activeTab === 'online' ? (
                onlineUrl ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    <span>رابط آمن أونلاين مُتحقق منه ويعمل من أي جوال فوراً</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold animate-pulse">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>
                      {tunnelStatus === 'verifying'
                        ? 'جاري تأكيد تفعيل الدومين قبل عرض الباركود...'
                        : tunnelStatus === 'error'
                          ? 'الرابط السحابي غير متصل (اضغط تحديث أو استخدم الواي فاي)'
                          : 'جاري ربط السيرفر السحابي أونلاين...'}
                    </span>
                  </span>
                )
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/40 text-[10px] font-bold">
                  <Wifi className="w-3 h-3 text-sky-400" />
                  <span>خاص بالأجهزة المتصلة بنفس شبكة الواي فاي أو نقطة الاتصال</span>
                </span>
              )}
            </div>

            {/* URL Display with Copy, External Open, and Refresh buttons */}
            <div className="flex items-center gap-1.5 text-xs font-mono text-amber-300 bg-slate-900/90 px-2.5 py-1.5 rounded-lg border border-slate-700 w-full justify-between">
              <span className="truncate text-[11px] ltr select-all" dir="ltr">{currentDisplayUrl}</span>
              <div className="flex items-center gap-1 flex-shrink-0">
                {activeTab === 'online' && (
                  <button
                    onClick={handleRefreshTunnel}
                    disabled={isRefreshing}
                    className="p-1 hover:text-white text-slate-400 disabled:opacity-30 transition-colors"
                    title="تحديث وإعادة توليد الرابط السحابي"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-amber-400' : ''}`} />
                  </button>
                )}
                {currentDisplayUrl.startsWith('http') && (
                  <button
                    onClick={() => window.open(currentDisplayUrl, '_blank')}
                    className="p-1 hover:text-white text-slate-400 transition-colors"
                    title="فتح الرابط في المتصفح"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={handleCopyLink}
                  disabled={!currentDisplayUrl.startsWith('http')}
                  className="p-1 hover:text-white text-slate-400 disabled:opacity-30 transition-colors"
                  title="نسخ الرابط"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Explanatory hint for contestants */}
            <div className="mt-2 text-[10px] text-slate-400 text-center leading-relaxed">
              {activeTab === 'online' ? (
                <span>🌐 يفتح من أي متصفح جوال (سفاري، كروم) عبر بيانات الشريحة (4G/5G) أو أي شبكة.</span>
              ) : (
                <span>📶 تأكد أن الجوال متصل بنفس شبكة الواي فاي للكمبيوتر أو نقطة اتصال الجوال (Hotspot).</span>
              )}
            </div>
          </div>

          {/* Real-time Registered Contestants Live Roster */}
          <div className="flex flex-col gap-2.5 h-full justify-between">
            
            <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 flex flex-col gap-2.5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                <div className="flex items-center gap-1.5 text-amber-300 font-bold text-xs">
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  <span>المتسابقون المسجلون لحظياً:</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold">
                  {registeredPlayers.length} متسابق متصل 🟢
                </span>
              </div>

              {/* Team A Roster */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-sky-300">
                  <span className="flex items-center gap-1">
                    <span>🔵</span>
                    <span>{teamAName}</span>
                  </span>
                  <span>({teamAPlayers.length})</span>
                </div>
                <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto custom-scrollbar">
                  {teamAPlayers.length > 0 ? (
                    teamAPlayers.map((p) => (
                      <span
                        key={p.id}
                        className="px-2 py-0.5 rounded-lg bg-sky-950/70 border border-sky-500/40 text-sky-200 text-[11px] font-bold animate-fadeIn"
                      >
                        {p.name}
                      </span>
                    ))
                  ) : (
                    <span className="text-[10px] text-slate-500">في انتظار تسجيل أعضاء الفريق...</span>
                  )}
                </div>
              </div>

              {/* Team B Roster */}
              <div className="space-y-1 pt-1.5 border-t border-slate-800/80">
                <div className="flex items-center justify-between text-[11px] font-bold text-pink-300">
                  <span className="flex items-center gap-1">
                    <span>🟣</span>
                    <span>{teamBName}</span>
                  </span>
                  <span>({teamBPlayers.length})</span>
                </div>
                <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto custom-scrollbar">
                  {teamBPlayers.length > 0 ? (
                    teamBPlayers.map((p) => (
                      <span
                        key={p.id}
                        className="px-2 py-0.5 rounded-lg bg-pink-950/70 border border-pink-500/40 text-pink-200 text-[11px] font-bold animate-fadeIn"
                      >
                        {p.name}
                      </span>
                    ))
                  ) : (
                    <span className="text-[10px] text-slate-500">في انتظار تسجيل أعضاء الفريق...</span>
                  )}
                </div>
              </div>

              {/* Audience / Independent Roster */}
              <div className="space-y-1 pt-1.5 border-t border-slate-800/80">
                <div className="flex items-center justify-between text-[11px] font-bold text-amber-300">
                  <span className="flex items-center gap-1">
                    <span>🟡</span>
                    <span>الجمهور (مشاركون أحرار)</span>
                  </span>
                  <span>({audiencePlayers.length})</span>
                </div>
                <div className="flex flex-wrap gap-1 max-h-12 overflow-y-auto custom-scrollbar">
                  {audiencePlayers.length > 0 ? (
                    audiencePlayers.map((p) => (
                      <span
                        key={p.id}
                        className="px-2 py-0.5 rounded-lg bg-amber-950/70 border border-amber-500/40 text-amber-200 text-[11px] font-bold animate-fadeIn"
                      >
                        {p.name}
                      </span>
                    ))
                  ) : (
                    <span className="text-[10px] text-slate-500">لا يوجد متسابقون بالجمهور حالياً</span>
                  )}
                </div>
              </div>

            </div>

            {/* Quick Helper Banner */}
            <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800 text-[11px] text-slate-300 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-amber-400 flex-shrink-0" />
              <span>يمكن للمتسابقين الانضمام أثناء سير المسابقة في أي وقت دون مقاطعة العرض.</span>
            </div>

          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between gap-3">
          <p className="text-[11px] text-slate-400">
            * يمكنك فتح الباركود في أي وقت أثناء المسابقة من خلال زر (الباركود 📱) في الشريط العلوي.
          </p>
          <button
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-sm transition-all shadow-lg shadow-amber-500/30 flex items-center gap-2 flex-shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>بدء التحدي الآن</span>
          </button>
        </div>

      </div>
    </div>
  );
};

export default JoinGameModal;
