import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import {
  Check,
  CheckCheck,
  ImagePlus,
  Loader2,
  MessageCircle,
  Minus,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  clearStoredChatSessionId,
  CS_MASCOT_URL,
  formatChatTime,
  generateChatSessionId,
  getStoredChatSessionId,
  saveChatSessionId,
  truncateMessagePreview,
  uploadChatImage,
  validateChatImageFile,
} from '../lib/chat';
import { db } from '../lib/firebase';
import { isValidSafeUrl } from '../lib/format';
import type { ChatMessage, ChatSession, ChatSettings } from '../types';

export function LiveChatWidget() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [justClicked, setJustClicked] = useState(false);

  const [chatSettings, setChatSettings] = useState<ChatSettings>({
    adminOnline: true,
    chatGreeting: 'Halo! Ada yang bisa kami bantu seputar top-up Robux atau pesananmu?',
    chatOfflineMessage: 'Admin sedang offline. Silakan tinggalkan pesan, kami akan segera membalas!',
  });

  const [sessionId, setSessionId] = useState<string | null>(() => getStoredChatSessionId());
  const [session, setSession] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionLoaded, setSessionLoaded] = useState(false);

  // Pre-chat form state
  const [nameInput, setNameInput] = useState('');
  const [waInput, setWaInput] = useState('');
  const [orderIdInput, setOrderIdInput] = useState('');
  const [firstMessageInput, setFirstMessageInput] = useState('');
  const [startingChat, setStartingChat] = useState(false);

  // Active message composer
  const [messageInput, setMessageInput] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreview, setPendingPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [confirmNewChat, setConfirmNewChat] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Pre-fill profile fields nicely for signed-in customers without overwriting edits
  useEffect(() => {
    if (profile?.fullName && !nameInput) setNameInput(profile.fullName.slice(0, 60));
    if (profile?.whatsapp && !waInput) setWaInput(profile.whatsapp.slice(0, 24));
  }, [profile, nameInput, waInput]);

  // Listen to admin Online/Offline status in real time
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'chat'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<ChatSettings>;
          setChatSettings((prev) => ({
            adminOnline: typeof data.adminOnline === 'boolean' ? data.adminOnline : prev.adminOnline,
            chatGreeting: data.chatGreeting || prev.chatGreeting,
            chatOfflineMessage: data.chatOfflineMessage || prev.chatOfflineMessage,
          }));
        }
      },
      (err) => {
        console.warn('Status live chat gagal dimuat:', err);
      },
    );
    return unsub;
  }, []);

  // Subscribe to visitor's own chat session and messages (strictly isolated by 64-hex sessionId)
  useEffect(() => {
    if (!sessionId) {
      setSession(null);
      setMessages([]);
      setSessionLoaded(true);
      return;
    }

    setSessionLoaded(false);
    const sessionRef = doc(db, 'chat_sessions', sessionId);
    const unsubSession = onSnapshot(
      sessionRef,
      (snap) => {
        if (snap.exists()) {
          setSession({ id: snap.id, ...(snap.data() as Omit<ChatSession, 'id'>) });
        } else {
          // Session was deleted by admin or not yet created
          setSession(null);
        }
        setSessionLoaded(true);
      },
      (err) => {
        console.warn('Sesi chat gagal dimuat:', err);
        setSessionLoaded(true);
      },
    );

    const msgsQuery = query(
      collection(db, 'chat_sessions', sessionId, 'chat_messages'),
      orderBy('timestamp', 'asc'),
      limit(150),
    );
    const unsubMsgs = onSnapshot(
      msgsQuery,
      (snap) => {
        const list: ChatMessage[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }));
        setMessages(list);
      },
      (err) => {
        console.warn('Pesan chat gagal dimuat:', err);
      },
    );

    return () => {
      unsubSession();
      unsubMsgs();
    };
  }, [sessionId]);

  // Auto-scroll to newest message
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isOpen, isMinimized]);

  // Mark incoming admin messages as read when visitor views the open chat window
  const markAdminMessagesRead = useCallback(async () => {
    if (!sessionId || !session || !isOpen || isMinimized) return;
    const unreadAdminMsgs = messages.filter((m) => m.sender === 'admin' && m.readStatus === 'sent');
    if (unreadAdminMsgs.length === 0 && (session.customerUnreadCount || 0) === 0) return;

    try {
      const batch = writeBatch(db);
      for (const m of unreadAdminMsgs) {
        batch.update(doc(db, 'chat_sessions', sessionId, 'chat_messages', m.id), {
          readStatus: 'read',
        });
      }
      if ((session.customerUnreadCount || 0) > 0) {
        batch.update(doc(db, 'chat_sessions', sessionId), {
          customerUnreadCount: 0,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      console.warn('Gagal menandai pesan dibaca:', err);
    }
  }, [sessionId, session, messages, isOpen, isMinimized]);

  useEffect(() => {
    if (isOpen && !isMinimized && session) {
      void markAdminMessagesRead();
    }
  }, [isOpen, isMinimized, session, messages.length, markAdminMessagesRead]);

  // Clean up object URL preview
  useEffect(() => {
    return () => {
      if (pendingPreview) URL.revokeObjectURL(pendingPreview);
    };
  }, [pendingPreview]);

  const unreadCount = session?.customerUnreadCount || 0;

  const handleToggleButton = () => {
    setJustClicked(true);
    setTimeout(() => setJustClicked(false), 260);
    if (!isOpen) {
      setIsOpen(true);
      setIsMinimized(false);
    } else if (isMinimized) {
      setIsMinimized(false);
    } else {
      setIsOpen(false);
    }
  };

  const handlePickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const err = validateChatImageFile(file);
    if (err) {
      showToast(err, 'warning');
      return;
    }
    if (pendingPreview) URL.revokeObjectURL(pendingPreview);
    setPendingFile(file);
    setPendingPreview(URL.createObjectURL(file));
  };

  const clearPendingImage = () => {
    if (pendingPreview) URL.revokeObjectURL(pendingPreview);
    setPendingFile(null);
    setPendingPreview(null);
  };

  const handleStartChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanWa = waInput.trim().slice(0, 24);
    const cleanOrderId = orderIdInput.trim().toUpperCase().slice(0, 40);
    const cleanFirst = firstMessageInput.trim();

    if (cleanName.length < 2) {
      showToast('Masukkan nama panggilan minimal 2 karakter.', 'warning');
      return;
    }

    const introText =
      cleanFirst ||
      (cleanOrderId
        ? `Halo Admin MAINBLOX, saya ingin menanyakan pesanan ${cleanOrderId}.`
        : 'Halo Admin MAINBLOX, saya butuh bantuan.');

    setStartingChat(true);
    try {
      const newSessionId = generateChatSessionId();
      const sessionRef = doc(db, 'chat_sessions', newSessionId);
      const msgRef = doc(collection(db, 'chat_sessions', newSessionId, 'chat_messages'));

      const batch = writeBatch(db);
      batch.set(sessionRef, {
        sessionId: newSessionId,
        customerName: cleanName.slice(0, 60),
        whatsapp: cleanWa,
        orderId: cleanOrderId,
        userId: user?.uid || '',
        status: 'open',
        lastMessage: truncateMessagePreview(introText, false),
        lastMessageSender: 'customer',
        lastMessageAt: serverTimestamp(),
        adminUnreadCount: 1,
        customerUnreadCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(msgRef, {
        sessionId: newSessionId,
        sender: 'customer',
        message: introText.slice(0, 2000),
        imageUrl: '',
        timestamp: serverTimestamp(),
        readStatus: 'sent',
      });

      await batch.commit();
      saveChatSessionId(newSessionId);
      setSessionId(newSessionId);
      setFirstMessageInput('');
      setConfirmNewChat(false);
    } catch (err) {
      console.error('Gagal memulai live chat:', err);
      showToast('Gagal memulai live chat. Coba lagi sebentar.', 'error');
    } finally {
      setStartingChat(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!sessionId || !session || sending) return;
    const text = messageInput.trim();
    if (!text && !pendingFile) return;

    setSending(true);
    try {
      let imageUrl = '';
      if (pendingFile) {
        imageUrl = await uploadChatImage(pendingFile, sessionId);
      }

      const nextUnread = (session.adminUnreadCount || 0) + 1;
      const msgRef = doc(collection(db, 'chat_sessions', sessionId, 'chat_messages'));
      const batch = writeBatch(db);
      batch.set(msgRef, {
        sessionId,
        sender: 'customer',
        message: text.slice(0, 2000),
        imageUrl,
        timestamp: serverTimestamp(),
        readStatus: 'sent',
      });
      batch.update(doc(db, 'chat_sessions', sessionId), {
        status: 'open',
        lastMessage: truncateMessagePreview(text, Boolean(imageUrl)),
        lastMessageSender: 'customer',
        lastMessageAt: serverTimestamp(),
        adminUnreadCount: nextUnread,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setMessageInput('');
      clearPendingImage();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim pesan.';
      showToast(msg, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleResetChat = () => {
    clearStoredChatSessionId();
    setSessionId(null);
    setSession(null);
    setMessages([]);
    setConfirmNewChat(false);
    clearPendingImage();
    setMessageInput('');
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendMessage();
    }
  };

  // Safe fallback if a session in localStorage was removed by admin
  const hasActiveSession = Boolean(sessionId && session);

  return (
    <>
      {/* Chat Window */}
      {isOpen && !isMinimized && (
        <div
          role="dialog"
          aria-label="Live Chat Customer Service MAINBLOX"
          className="fixed z-50 right-3 bottom-[148px] sm:right-5 sm:bottom-[154px] lg:right-6 lg:bottom-[98px] w-[calc(100vw-24px)] sm:w-[390px] max-w-[390px] h-[min(540px,calc(100dvh-166px))] lg:h-[min(560px,calc(100dvh-124px))] bg-white border-[3px] border-[#0C331D] rounded-3xl shadow-[0_6px_0_#0C331D] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="halftone-green border-b-[3px] border-[#0C331D] px-4 py-3 flex items-center justify-between gap-2.5 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative w-10 h-10 rounded-2xl bg-white border-2 border-[#0C331D] overflow-hidden shrink-0 flex items-center justify-center">
                <img
                  src={CS_MASCOT_URL}
                  alt="CS MAINBLOX"
                  className="w-11 h-11 object-cover object-top scale-110"
                />
                <span
                  className={`absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border-[1.5px] border-white ${
                    chatSettings.adminOnline ? 'bg-[#15B853]' : 'bg-slate-400'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-sm text-white leading-tight truncate comic-text-stroke">
                  Customer Service MAINBLOX
                </p>
                <p className="text-[11px] font-bold text-[#0C331D] flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`w-2 h-2 rounded-full border border-[#0C331D] ${
                      chatSettings.adminOnline ? 'bg-[#B8F5CE]' : 'bg-slate-300'
                    }`}
                  />
                  <span>{chatSettings.adminOnline ? 'Admin Online' : 'Admin Offline'}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {hasActiveSession && (
                <button
                  type="button"
                  onClick={() => setConfirmNewChat((v) => !v)}
                  title="Mulai chat baru"
                  aria-label="Mulai chat baru"
                  className="w-8 h-8 rounded-full bg-white/95 border-2 border-[#0C331D] flex items-center justify-center text-[#0C331D] hover:bg-[#F9DC3B] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={2.5} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsMinimized(true)}
                title="Minimize"
                aria-label="Minimize chat"
                className="w-8 h-8 rounded-full bg-white/95 border-2 border-[#0C331D] flex items-center justify-center text-[#0C331D] hover:bg-[#E9FAEF] cursor-pointer"
              >
                <Minus className="w-4 h-4" strokeWidth={2.8} />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Tutup"
                aria-label="Tutup chat"
                className="w-8 h-8 rounded-full bg-white/95 border-2 border-[#0C331D] flex items-center justify-center text-[#0C331D] hover:bg-rose-100 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={2.8} />
              </button>
            </div>
          </div>

          {/* Inline Reset Confirmation */}
          {confirmNewChat && hasActiveSession && (
            <div className="bg-[#FFFDF0] border-b-2 border-[#0C331D] px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#0C331D]">Mulai sesi percakapan baru?</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmNewChat(false)}
                  className="px-2.5 py-1 rounded-full bg-white border border-[#0C331D] font-bold text-[#0C331D] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleResetChat}
                  className="px-2.5 py-1 rounded-full bg-[#15B853] border border-[#0C331D] font-bold text-white cursor-pointer"
                >
                  Mulai Baru
                </button>
              </div>
            </div>
          )}

          {/* Body */}
          {!sessionLoaded && sessionId ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 bg-[#F6FBF7]">
              <Loader2 className="w-7 h-7 animate-spin text-[#15B853]" />
              <p className="mt-2 text-xs font-bold text-[#4A6B57]">Memuat riwayat percakapan...</p>
            </div>
          ) : !hasActiveSession ? (
            /* Pre-chat form */
            <form
              onSubmit={handleStartChat}
              className="flex-1 overflow-y-auto p-4 bg-[#F6FBF7] space-y-3"
            >
              <div className="bg-white border-2 border-[#0C331D] rounded-2xl p-3 flex items-start gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E9FAEF] border border-[#0C331D] flex items-center justify-center shrink-0 overflow-hidden">
                  <img
                    src={CS_MASCOT_URL}
                    alt="Mascot"
                    className="w-10 h-10 object-cover object-top"
                  />
                </div>
                <p className="text-xs font-semibold text-[#0C331D] leading-relaxed">
                  {chatSettings.adminOnline
                    ? chatSettings.chatGreeting
                    : chatSettings.chatOfflineMessage}
                </p>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#0C331D] mb-1">
                  Nama Panggilan <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Contoh: Budi"
                  className="w-full rounded-xl bg-white border-2 border-[#0C331D] px-3 py-2 text-sm font-semibold text-[#0C331D] focus:outline-none focus:ring-2 focus:ring-[#15B853]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-extrabold text-[#0C331D] mb-1">
                    No. WhatsApp <span className="text-[#4A6B57] font-semibold">(Opsional)</span>
                  </label>
                  <input
                    type="tel"
                    maxLength={24}
                    value={waInput}
                    onChange={(e) => setWaInput(e.target.value)}
                    placeholder="0812xxxx"
                    className="w-full rounded-xl bg-white border-2 border-[#0C331D] px-3 py-2 text-sm font-semibold text-[#0C331D] focus:outline-none focus:ring-2 focus:ring-[#15B853]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-[#0C331D] mb-1">
                    No. Pesanan <span className="text-[#4A6B57] font-semibold">(Opsional)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={orderIdInput}
                    onChange={(e) => setOrderIdInput(e.target.value)}
                    placeholder="MBX-XXXX"
                    className="w-full rounded-xl bg-white border-2 border-[#0C331D] px-3 py-2 text-sm font-semibold text-[#0C331D] uppercase focus:outline-none focus:ring-2 focus:ring-[#15B853]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#0C331D] mb-1">
                  Pesan Awal <span className="text-[#4A6B57] font-semibold">(Opsional)</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={firstMessageInput}
                  onChange={(e) => setFirstMessageInput(e.target.value)}
                  placeholder="Tulis pertanyaan atau kendalamu di sini..."
                  className="w-full rounded-xl bg-white border-2 border-[#0C331D] px-3 py-2 text-sm font-semibold text-[#0C331D] focus:outline-none focus:ring-2 focus:ring-[#15B853] resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={startingChat}
                className="w-full comic-btn rounded-2xl bg-[#15B853] hover:bg-[#109E46] text-white font-display font-bold text-sm py-2.5 flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {startingChat ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Memulai Chat...
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-4 h-4" strokeWidth={2.5} />
                    Mulai Live Chat
                  </>
                )}
              </button>

              <p className="text-[10px] text-center font-semibold text-[#4A6B57]">
                Tidak perlu login. Riwayat chat otomatis tersimpan di perangkat ini.
              </p>
            </form>
          ) : (
            /* Active Chat Room */
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-3.5 py-3 bg-[#F6FBF7] space-y-2.5">
                <div className="text-center">
                  <span className="inline-block px-3 py-1 rounded-full bg-white border border-[#0C331D]/20 text-[10px] font-bold text-[#4A6B57]">
                    {session?.customerName}
                    {session?.orderId ? ` · ${session.orderId}` : ''}
                  </span>
                </div>

                {!chatSettings.adminOnline && (
                  <div className="rounded-xl bg-[#FFFDF0] border border-[#0C331D]/30 px-3 py-2 text-[11px] font-semibold text-[#0C331D]">
                    {chatSettings.chatOfflineMessage}
                  </div>
                )}

                {session?.status === 'closed' && (
                  <div className="rounded-xl bg-[#E9FAEF] border border-[#15B853] px-3 py-2 text-[11px] font-bold text-[#0C331D] text-center">
                    Percakapan telah ditandai selesai. Kirim pesan baru untuk membuka kembali.
                  </div>
                )}

                {messages.length === 0 ? (
                  <p className="text-center text-xs font-semibold text-[#4A6B57] py-6">
                    Belum ada pesan. Kirim pesan pertama ke admin!
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isCustomer = msg.sender === 'customer';
                    const safeImg = msg.imageUrl && isValidSafeUrl(msg.imageUrl) ? msg.imageUrl : '';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isCustomer ? 'items-end' : 'items-start'}`}
                      >
                        {!isCustomer && (
                          <span className="text-[10px] font-extrabold text-[#15B853] mb-0.5 px-1">
                            CS MAINBLOX
                          </span>
                        )}
                        <div
                          className={`max-w-[82%] rounded-2xl px-3 py-2 border-2 border-[#0C331D] shadow-[0_2px_0_#0C331D] ${
                            isCustomer
                              ? 'bg-[#15B853] text-white rounded-br-sm'
                              : 'bg-white text-[#0C331D] rounded-bl-sm'
                          }`}
                        >
                          {safeImg && (
                            <button
                              type="button"
                              onClick={() => setLightboxUrl(safeImg)}
                              className="block mb-1.5 rounded-xl overflow-hidden border border-[#0C331D]/30 cursor-zoom-in"
                            >
                              <img
                                src={safeImg}
                                alt="Lampiran chat"
                                className="max-h-48 w-full object-cover"
                              />
                            </button>
                          )}
                          {msg.message && (
                            <p className="text-xs sm:text-[13px] font-semibold whitespace-pre-wrap break-words leading-relaxed">
                              {msg.message}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 mt-0.5 px-1 text-[10px] font-semibold text-[#4A6B57]">
                          <span>{formatChatTime(msg.timestamp)}</span>
                          {isCustomer &&
                            (msg.readStatus === 'read' ? (
                              <span className="inline-flex items-center gap-0.5 text-[#15B853] font-bold">
                                <CheckCheck className="w-3 h-3" /> Dibaca
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5">
                                <Check className="w-3 h-3" /> Terkirim
                              </span>
                            ))}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Image Preview before send */}
              {pendingPreview && (
                <div className="px-3 py-2 bg-[#E9FAEF] border-t-2 border-[#0C331D] flex items-center gap-2.5 shrink-0">
                  <img
                    src={pendingPreview}
                    alt="Pratinjau lampiran"
                    className="w-12 h-12 rounded-xl object-cover border-2 border-[#0C331D]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-extrabold text-[#0C331D] truncate">
                      {pendingFile?.name || 'Gambar siap dikirim'}
                    </p>
                    <p className="text-[10px] font-semibold text-[#4A6B57]">
                      Klik kirim untuk mengunggah
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearPendingImage}
                    aria-label="Hapus gambar"
                    className="w-7 h-7 rounded-full bg-white border border-[#0C331D] flex items-center justify-center text-[#0C331D] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={handleSendMessage}
                className="bg-white border-t-[2.5px] border-[#0C331D] p-2.5 flex items-end gap-2 shrink-0"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handlePickImage}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={sending}
                  title="Kirim gambar / bukti bayar"
                  aria-label="Kirim gambar"
                  className="w-10 h-10 rounded-xl bg-[#E9FAEF] border-2 border-[#0C331D] flex items-center justify-center text-[#0C331D] hover:bg-[#D5F5E1] shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" strokeWidth={2.4} />
                </button>
                <textarea
                  rows={1}
                  maxLength={2000}
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  placeholder="Tulis pesan..."
                  className="flex-1 max-h-24 rounded-xl bg-[#F6FBF7] border-2 border-[#0C331D] px-3 py-2 text-sm font-semibold text-[#0C331D] focus:outline-none focus:ring-2 focus:ring-[#15B853] resize-none"
                />
                <button
                  type="submit"
                  disabled={sending || (!messageInput.trim() && !pendingFile)}
                  aria-label="Kirim pesan"
                  className="w-10 h-10 rounded-xl bg-[#15B853] hover:bg-[#109E46] border-2 border-[#0C331D] shadow-[0_2px_0_#0C331D] flex items-center justify-center text-white shrink-0 disabled:opacity-50 cursor-pointer active:translate-y-0.5 active:shadow-none"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" strokeWidth={2.5} />
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Minimized Pill */}
      {isOpen && isMinimized && (
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="fixed z-50 right-3 bottom-[148px] sm:right-5 sm:bottom-[154px] lg:right-6 lg:bottom-[98px] comic-btn rounded-full bg-white px-3.5 py-2 flex items-center gap-2 text-xs font-extrabold text-[#0C331D] cursor-pointer"
        >
          <span
            className={`w-2.5 h-2.5 rounded-full border border-[#0C331D] ${
              chatSettings.adminOnline ? 'bg-[#15B853]' : 'bg-slate-400'
            }`}
          />
          <span>CS MAINBLOX</span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] leading-none">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Floating Customer Service Button */}
      <button
        type="button"
        onClick={handleToggleButton}
        aria-label="Buka Live Chat Customer Service MAINBLOX"
        title="Customer Service MAINBLOX"
        className={`fixed z-40 right-3.5 bottom-[78px] sm:right-5 sm:bottom-[80px] lg:right-6 lg:bottom-6 group focus:outline-none focus-visible:ring-4 focus-visible:ring-[#15B853]/50 rounded-full cursor-pointer transition-transform duration-200 ${
          justClicked ? 'scale-90' : 'hover:scale-105 active:scale-95'
        }`}
      >
        <div className="relative w-[60px] h-[60px] sm:w-[66px] sm:h-[66px] rounded-full bg-white border-[3px] border-[#0C331D] shadow-[0_4px_0_#0C331D] flex items-center justify-center p-[3px]">
          <div className="w-full h-full rounded-full bg-gradient-to-b from-[#E9FAEF] via-white to-[#B8F5CE] border-2 border-[#15B853] overflow-hidden flex items-end justify-center">
            <img
              src={CS_MASCOT_URL}
              alt="Customer Service MAINBLOX"
              className="w-[126%] h-[126%] max-w-none object-contain object-bottom translate-y-[4px] select-none pointer-events-none"
              draggable={false}
            />
          </div>

          {/* Online/Offline Status Dot */}
          <span
            title={chatSettings.adminOnline ? 'Admin Online' : 'Admin Offline'}
            className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-[2.5px] border-[#0C331D] flex items-center justify-center ${
              chatSettings.adminOnline ? 'bg-[#15B853]' : 'bg-slate-400'
            }`}
          >
            {chatSettings.adminOnline && (
              <span className="w-full h-full rounded-full bg-[#15B853] animate-ping opacity-60" />
            )}
          </span>

          {/* Unread Badge */}
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full bg-rose-600 border-2 border-[#0C331D] text-white text-[11px] font-extrabold flex items-center justify-center leading-none shadow-sm">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </div>
      </button>

      {/* Lightbox Preview */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[60] bg-[#0C331D]/80 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-w-3xl max-h-[85vh] bg-white rounded-3xl border-[3px] border-[#0C331D] p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Tutup pratinjau"
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white border-2 border-[#0C331D] flex items-center justify-center text-[#0C331D] hover:bg-rose-100 cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={2.8} />
            </button>
            <img
              src={lightboxUrl}
              alt="Gambar penuh"
              className="max-h-[80vh] w-auto rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </>
  );
}
