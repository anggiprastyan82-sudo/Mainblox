import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  ImagePlus,
  Loader2,
  MessageCircle,
  Phone,
  RotateCcw,
  Search,
  Send,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import {
  CS_MASCOT_URL,
  formatChatTime,
  truncateMessagePreview,
  uploadChatImage,
  validateChatImageFile,
} from '../../lib/chat';
import { db } from '../../lib/firebase';
import { buildWhatsAppLink, isValidSafeUrl } from '../../lib/format';
import type { ChatMessage, ChatSession, ChatSettings } from '../../types';

interface AdminLiveChatProps {
  sessions: ChatSession[];
  chatSettings: ChatSettings;
}

export function AdminLiveChat({ sessions, chatSettings }: AdminLiveChatProps) {
  const { showToast } = useToast();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [replyText, setReplyText] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreview, setPendingPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [togglingOnline, setTogglingOnline] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedId) || null,
    [sessions, selectedId],
  );

  // If the selected session gets deleted, clear selection
  useEffect(() => {
    if (selectedId && !sessions.some((s) => s.id === selectedId)) {
      setSelectedId(null);
      setMessages([]);
    }
  }, [sessions, selectedId]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.customerName.toLowerCase().includes(q) ||
        s.whatsapp.toLowerCase().includes(q) ||
        s.orderId.toLowerCase().includes(q) ||
        s.lastMessage.toLowerCase().includes(q)
      );
    });
  }, [sessions, statusFilter, searchQuery]);

  const totalUnread = useMemo(
    () => sessions.reduce((acc, s) => acc + (s.adminUnreadCount || 0), 0),
    [sessions],
  );

  // Realtime messages subscription for selected session
  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    setLoadingMessages(true);
    const q = query(
      collection(db, 'chat_sessions', selectedId, 'chat_messages'),
      orderBy('timestamp', 'asc'),
      limit(200),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ChatMessage[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }));
        setMessages(list);
        setLoadingMessages(false);
      },
      (err) => {
        console.error('Gagal memuat pesan chat:', err);
        showToast('Gagal memuat pesan percakapan.', 'error');
        setLoadingMessages(false);
      },
    );
    return unsub;
  }, [selectedId, showToast]);

  // Auto-scroll to latest message
  useEffect(() => {
    if (selectedId) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, selectedId]);

  // Automatically mark customer messages as read when admin opens the conversation
  const markCustomerMessagesRead = useCallback(async () => {
    if (!selectedId || !selectedSession) return;
    const unreadCustomerMsgs = messages.filter(
      (m) => m.sender === 'customer' && m.readStatus === 'sent',
    );
    if (unreadCustomerMsgs.length === 0 && (selectedSession.adminUnreadCount || 0) === 0) return;
    try {
      const batch = writeBatch(db);
      for (const m of unreadCustomerMsgs) {
        batch.update(doc(db, 'chat_sessions', selectedId, 'chat_messages', m.id), {
          readStatus: 'read',
        });
      }
      if ((selectedSession.adminUnreadCount || 0) > 0) {
        batch.update(doc(db, 'chat_sessions', selectedId), {
          adminUnreadCount: 0,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      console.warn('Gagal menandai pesan customer dibaca:', err);
    }
  }, [selectedId, selectedSession, messages]);

  useEffect(() => {
    if (selectedId && selectedSession) {
      void markCustomerMessagesRead();
    }
  }, [selectedId, selectedSession, messages.length, markCustomerMessagesRead]);

  useEffect(() => {
    return () => {
      if (pendingPreview) URL.revokeObjectURL(pendingPreview);
    };
  }, [pendingPreview]);

  const handleToggleOnline = async () => {
    setTogglingOnline(true);
    try {
      await setDoc(
        doc(db, 'settings', 'chat'),
        {
          adminOnline: !chatSettings.adminOnline,
          chatGreeting:
            chatSettings.chatGreeting ||
            'Halo! Ada yang bisa kami bantu seputar top-up Robux atau pesananmu?',
          chatOfflineMessage:
            chatSettings.chatOfflineMessage ||
            'Admin sedang offline. Silakan tinggalkan pesan, kami akan segera membalas!',
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      showToast(
        !chatSettings.adminOnline
          ? 'Status Live Chat diubah ke ONLINE.'
          : 'Status Live Chat diubah ke OFFLINE.',
        'success',
      );
    } catch (err) {
      console.error('Gagal mengubah status online:', err);
      showToast('Gagal mengubah status online/offline.', 'error');
    } finally {
      setTogglingOnline(false);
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

  const handleSendReply = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedId || !selectedSession || sending) return;
    const text = replyText.trim();
    if (!text && !pendingFile) return;

    setSending(true);
    try {
      let imageUrl = '';
      if (pendingFile) {
        imageUrl = await uploadChatImage(pendingFile, selectedId);
      }

      const msgRef = doc(collection(db, 'chat_sessions', selectedId, 'chat_messages'));
      const batch = writeBatch(db);
      batch.set(msgRef, {
        sessionId: selectedId,
        sender: 'admin',
        message: text.slice(0, 2000),
        imageUrl,
        timestamp: serverTimestamp(),
        readStatus: 'sent',
      });
      batch.update(doc(db, 'chat_sessions', selectedId), {
        lastMessage: truncateMessagePreview(text, Boolean(imageUrl)),
        lastMessageSender: 'admin',
        lastMessageAt: serverTimestamp(),
        customerUnreadCount: (selectedSession.customerUnreadCount || 0) + 1,
        adminUnreadCount: 0,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setReplyText('');
      clearPendingImage();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim balasan.';
      showToast(msg, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleToggleSessionStatus = async () => {
    if (!selectedId || !selectedSession) return;
    const nextStatus = selectedSession.status === 'open' ? 'closed' : 'open';
    setUpdatingStatus(true);
    try {
      await updateDoc(doc(db, 'chat_sessions', selectedId), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(
        nextStatus === 'closed'
          ? 'Percakapan ditandai selesai.'
          : 'Percakapan dibuka kembali.',
        'success',
      );
    } catch (err) {
      console.error('Gagal mengubah status sesi:', err);
      showToast('Gagal memperbarui status percakapan.', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDeleteSession = async (sessionIdToDelete: string) => {
    setDeleting(true);
    try {
      const msgsSnap = await getDocs(
        query(collection(db, 'chat_sessions', sessionIdToDelete, 'chat_messages'), limit(300)),
      );
      const batch = writeBatch(db);
      msgsSnap.forEach((d) => batch.delete(d.ref));
      batch.delete(doc(db, 'chat_sessions', sessionIdToDelete));
      await batch.commit();

      if (selectedId === sessionIdToDelete) {
        setSelectedId(null);
        setMessages([]);
      }
      setConfirmDeleteId(null);
      showToast('Percakapan berhasil dihapus.', 'success');
    } catch (err) {
      console.error('Gagal menghapus percakapan:', err);
      showToast('Gagal menghapus percakapan.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleReplyKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendReply();
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0C331D] flex items-center gap-2.5">
            <span>Live Chat Customer Service</span>
            {totalUnread > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-xs font-extrabold border-2 border-[#0C331D]">
                {totalUnread} belum dibaca
              </span>
            )}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-[#4A6B57] mt-0.5">
            Balas pesan pelanggan secara realtime langsung dari dashboard.
          </p>
        </div>

        {/* Admin Online/Offline Toggle */}
        <button
          type="button"
          onClick={handleToggleOnline}
          disabled={togglingOnline}
          className={`comic-btn rounded-full px-4 py-2 text-xs font-extrabold flex items-center gap-2 self-start sm:self-auto cursor-pointer disabled:opacity-60 ${
            chatSettings.adminOnline
              ? 'bg-[#15B853] text-white hover:bg-[#109E46]'
              : 'bg-slate-200 text-[#0C331D] hover:bg-slate-300'
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full border border-[#0C331D] ${
              chatSettings.adminOnline ? 'bg-[#B8F5CE]' : 'bg-slate-500'
            }`}
          />
          {togglingOnline
            ? 'Menyimpan...'
            : chatSettings.adminOnline
              ? 'Status: ONLINE'
              : 'Status: OFFLINE'}
        </button>
      </div>

      {/* Main Split Console */}
      <div className="bg-white comic-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-[340px_1fr] h-[calc(100dvh-210px)] min-h-[520px] max-h-[760px]">
        {/* Left: Conversation List */}
        <div
          className={`flex flex-col border-r-0 lg:border-r-[3px] border-[#0C331D] bg-[#F6FBF7] overflow-hidden ${
            selectedSession ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3 bg-white border-b-2 border-[#0C331D] space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#4A6B57] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, WA, pesanan..."
                className="w-full rounded-xl bg-[#F6FBF7] border-2 border-[#0C331D] pl-9 pr-3 py-2 text-xs font-semibold text-[#0C331D] focus:outline-none focus:ring-2 focus:ring-[#15B853]"
              />
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `Semua (${sessions.length})` },
                  { id: 'open', label: 'Aktif' },
                  { id: 'closed', label: 'Selesai' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`flex-1 rounded-full py-1.5 text-[11px] font-extrabold border-2 transition-colors cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-[#0C331D] border-[#0C331D] text-white'
                      : 'bg-white border-[#0C331D]/30 text-[#0C331D] hover:bg-[#E9FAEF]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#0C331D]/15">
            {filteredSessions.length === 0 ? (
              <div className="p-8 text-center">
                <MessageCircle className="w-9 h-9 mx-auto text-[#15B853]/50" />
                <p className="mt-2 text-xs font-bold text-[#4A6B57]">
                  Belum ada percakapan masuk.
                </p>
              </div>
            ) : (
              filteredSessions.map((s) => {
                const active = selectedId === s.id;
                const unread = s.adminUnreadCount || 0;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E9FAEF] border-l-4 border-[#15B853]'
                        : 'bg-white hover:bg-[#F6FBF7]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold text-sm text-[#0C331D] truncate">{s.customerName}</p>
                      <span className="text-[10px] font-semibold text-[#4A6B57] shrink-0">
                        {formatChatTime(s.lastMessageAt || s.updatedAt)}
                      </span>
                    </div>

                    {(s.orderId || s.whatsapp) && (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {s.orderId && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFFDF0] border border-[#0C331D]/30 text-[10px] font-bold text-[#0C331D]">
                            <ShoppingBag className="w-2.5 h-2.5" /> {s.orderId}
                          </span>
                        )}
                        {s.whatsapp && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E9FAEF] border border-[#15B853]/40 text-[10px] font-bold text-[#0C331D]">
                            <Phone className="w-2.5 h-2.5" /> {s.whatsapp}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-[#4A6B57] truncate">
                        {s.lastMessageSender === 'admin' ? 'Anda: ' : ''}
                        {s.lastMessage}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {s.status === 'closed' && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-200 text-[9px] font-extrabold text-slate-700">
                            Selesai
                          </span>
                        )}
                        {unread > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center">
                            {unread > 99 ? '99+' : unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Conversation */}
        <div
          className={`flex flex-col bg-white overflow-hidden ${
            !selectedSession ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {!selectedSession ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#F6FBF7]">
              <img
                src={CS_MASCOT_URL}
                alt="MAINBLOX Live Chat"
                className="w-28 h-28 object-contain opacity-90"
              />
              <h2 className="mt-3 font-display text-xl font-bold text-[#0C331D]">
                Pilih Percakapan
              </h2>
              <p className="mt-1 text-xs font-semibold text-[#4A6B57] max-w-xs">
                Pilih chat pembeli di sebelah kiri untuk membalas pesan secara realtime.
              </p>
            </div>
          ) : (
            <>
              {/* Conversation Header */}
              <div className="px-4 py-3 bg-[#E9FAEF] border-b-[2.5px] border-[#0C331D] flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Kembali ke daftar chat"
                    className="lg:hidden w-8 h-8 rounded-full bg-white border-2 border-[#0C331D] flex items-center justify-center text-[#0C331D] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-display font-bold text-base text-[#0C331D] truncate">
                        {selectedSession.customerName}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border border-[#0C331D] ${
                          selectedSession.status === 'open'
                            ? 'bg-[#B8F5CE] text-[#0C331D]'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {selectedSession.status === 'open' ? 'Aktif' : 'Selesai'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#4A6B57] mt-0.5">
                      {selectedSession.whatsapp && (
                        <a
                          href={buildWhatsAppLink(selectedSession.whatsapp)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#15B853] font-bold hover:underline"
                        >
                          WA: {selectedSession.whatsapp}
                        </a>
                      )}
                      {selectedSession.orderId && (
                        <span className="font-bold text-[#0C331D]">
                          Order: {selectedSession.orderId}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleSessionStatus}
                    disabled={updatingStatus}
                    className="comic-btn rounded-full bg-white px-3 py-1.5 text-[11px] font-extrabold text-[#0C331D] hover:bg-[#FFFDF0] flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {selectedSession.status === 'open' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#15B853]" /> Tandai Selesai
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-3.5 h-3.5 text-[#15B853]" /> Buka Kembali
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selectedSession.id)}
                    aria-label="Hapus percakapan"
                    title="Hapus percakapan"
                    className="comic-btn w-8 h-8 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 bg-[#F6FBF7] space-y-3">
                {loadingMessages ? (
                  <div className="py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#15B853]" />
                  </div>
                ) : messages.length === 0 ? (
                  <p className="py-12 text-center text-xs font-semibold text-[#4A6B57]">
                    Belum ada pesan dalam sesi ini.
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isAdminMsg = msg.sender === 'admin';
                    const safeImg = msg.imageUrl && isValidSafeUrl(msg.imageUrl) ? msg.imageUrl : '';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                      >
                        <span className="text-[10px] font-bold text-[#4A6B57] mb-0.5 px-1">
                          {isAdminMsg ? 'Anda (Admin)' : selectedSession.customerName}
                        </span>
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2.5 border-2 border-[#0C331D] shadow-[0_2px_0_#0C331D] ${
                            isAdminMsg
                              ? 'bg-[#0C331D] text-white rounded-br-sm'
                              : 'bg-white text-[#0C331D] rounded-bl-sm'
                          }`}
                        >
                          {safeImg && (
                            <button
                              type="button"
                              onClick={() => setLightboxUrl(safeImg)}
                              className="block mb-1.5 rounded-xl overflow-hidden border border-black/20 cursor-zoom-in"
                            >
                              <img
                                src={safeImg}
                                alt="Gambar percakapan"
                                className="max-h-60 w-full object-cover"
                              />
                            </button>
                          )}
                          {msg.message && (
                            <p className="text-xs sm:text-sm font-medium whitespace-pre-wrap break-words leading-relaxed">
                              {msg.message}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 mt-0.5 px-1 text-[10px] font-semibold text-[#4A6B57]">
                          <span>{formatChatTime(msg.timestamp)}</span>
                          {isAdminMsg &&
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

              {/* Pending Image Preview */}
              {pendingPreview && (
                <div className="px-4 py-2 bg-[#E9FAEF] border-t-2 border-[#0C331D] flex items-center gap-3 shrink-0">
                  <img
                    src={pendingPreview}
                    alt="Pratinjau lampiran"
                    className="w-12 h-12 rounded-xl object-cover border-2 border-[#0C331D]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-extrabold text-[#0C331D] truncate">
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
                    className="w-7 h-7 rounded-full bg-white border border-[#0C331D] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={handleSendReply}
                className="p-3 bg-white border-t-[2.5px] border-[#0C331D] flex items-end gap-2 shrink-0"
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
                  title="Kirim gambar"
                  aria-label="Kirim gambar"
                  className="w-10 h-10 rounded-xl bg-[#E9FAEF] border-2 border-[#0C331D] flex items-center justify-center text-[#0C331D] hover:bg-[#D5F5E1] shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                </button>
                <textarea
                  rows={1}
                  maxLength={2000}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={handleReplyKeyDown}
                  placeholder="Tulis balasan untuk pelanggan..."
                  className="flex-1 max-h-28 rounded-xl bg-[#F6FBF7] border-2 border-[#0C331D] px-3 py-2 text-sm font-semibold text-[#0C331D] focus:outline-none focus:ring-2 focus:ring-[#15B853] resize-none"
                />
                <button
                  type="submit"
                  disabled={sending || (!replyText.trim() && !pendingFile)}
                  className="comic-btn rounded-xl bg-[#15B853] hover:bg-[#109E46] text-white px-4 h-10 flex items-center justify-center gap-1.5 text-xs font-extrabold shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="w-4 h-4" /> Kirim
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 bg-[#0C331D]/60 flex items-center justify-center p-4"
          onClick={() => !deleting && setConfirmDeleteId(null)}
        >
          <div
            className="max-w-sm w-full bg-white comic-card rounded-3xl p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <Trash2 className="w-10 h-10 mx-auto text-rose-600" />
            <h3 className="mt-2 font-display text-xl font-bold text-[#0C331D]">
              Hapus Percakapan?
            </h3>
            <p className="mt-1.5 text-xs font-semibold text-[#4A6B57]">
              Seluruh riwayat pesan pada sesi ini akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteId(null)}
                className="comic-btn rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0C331D] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => handleDeleteSession(confirmDeleteId)}
                className="comic-btn rounded-full bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[60] bg-[#0C331D]/80 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-w-4xl max-h-[88vh] bg-white rounded-3xl border-[3px] border-[#0C331D] p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Tutup pratinjau"
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white border-2 border-[#0C331D] flex items-center justify-center text-[#0C331D] hover:bg-rose-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={lightboxUrl}
              alt="Gambar penuh"
              className="max-h-[82vh] w-auto rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
