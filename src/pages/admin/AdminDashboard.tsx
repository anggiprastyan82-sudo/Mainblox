import React, { useCallback, useEffect, useState } from 'react';
import { collection, doc, getDocs, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  Activity,
  ArrowLeft,
  CreditCard,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { db } from '../../lib/firebase';
import type {
  ActivityLog,
  AdminMember,
  AdminTab,
  AppRoute,
  Category,
  ChatSession,
  ChatSettings,
  OrderRecord,
  PaymentRecord,
  Product,
  SiteBanner,
  UserProfile,
} from '../../types';
import { MainbloxLogo } from '../../components/MainbloxArtwork';
import { AdminCategories } from './AdminCategories';
import { AdminLiveChat } from './AdminLiveChat';
import { AdminOrders } from './AdminOrders';
import { AdminOverview } from './AdminOverview';
import { AdminProducts } from './AdminProducts';
import {
  AdminBanners,
  AdminCustomers,
  AdminLogs,
  AdminManagement,
  AdminSettings,
} from './AdminSettingsAndMore';

interface AdminDashboardProps {
  initialTab?: AdminTab;
  navigate: (next: AppRoute) => void;
}

export function AdminDashboard({ initialTab = 'overview', navigate }: AdminDashboardProps) {
  const { user, authReady, isAdmin, isSuperAdmin, isOwner, logout } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [mobileMenu, setMobileMenu] = useState(false);

  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [costPrices, setCostPrices] = useState<Record<string, number>>({});
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [banners, setBanners] = useState<SiteBanner[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [chatSettings, setChatSettings] = useState<ChatSettings>({
    adminOnline: true,
    chatGreeting: 'Halo! Ada yang bisa kami bantu seputar top-up Robux atau pesananmu?',
    chatOfflineMessage: 'Admin sedang offline. Silakan tinggalkan pesan, kami akan segera membalas!',
  });

  const loadAll = useCallback(async () => {
    if (!authReady || !isAdmin) return;
    setLoading(true);
    try {
      const [pSnap, pcSnap, cSnap, oSnap, paySnap, uSnap, bSnap, lSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'products'), limit(200))),
        getDocs(query(collection(db, 'product_costs'), limit(200))),
        getDocs(query(collection(db, 'categories'), limit(100))),
        getDocs(query(collection(db, 'orders'), limit(300))),
        getDocs(query(collection(db, 'payments'), limit(300))),
        getDocs(query(collection(db, 'users'), limit(300))),
        getDocs(query(collection(db, 'site_content'), limit(50))),
        getDocs(query(collection(db, 'activity_logs'), limit(200))),
        getDocs(query(collection(db, 'admins'), limit(100))),
      ]);

      const pList: Product[] = [];
      pSnap.forEach((d) => pList.push({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
      pList.sort((a, b) => a.displayOrder - b.displayOrder);
      setProducts(pList);

      const pcMap: Record<string, number> = {};
      pcSnap.forEach((d) => {
        const data = d.data() as { costPrice?: number };
        if (typeof data.costPrice === 'number' && Number.isFinite(data.costPrice)) {
          pcMap[d.id] = data.costPrice;
        }
      });
      setCostPrices(pcMap);

      const cList: Category[] = [];
      cSnap.forEach((d) => cList.push({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }));
      cList.sort((a, b) => a.displayOrder - b.displayOrder);
      setCategories(cList);

      const oList: OrderRecord[] = [];
      oSnap.forEach((d) => oList.push({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
      oList.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setOrders(oList);

      const payList: PaymentRecord[] = [];
      paySnap.forEach((d) => payList.push({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }));
      payList.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setPayments(payList);

      const uList: UserProfile[] = [];
      uSnap.forEach((d) => uList.push(d.data() as UserProfile));
      setCustomers(uList);

      const bList: SiteBanner[] = [];
      bSnap.forEach((d) => bList.push({ id: d.id, ...(d.data() as Omit<SiteBanner, 'id'>) }));
      bList.sort((a, b) => a.displayOrder - b.displayOrder);
      setBanners(bList);

      const lList: ActivityLog[] = [];
      lSnap.forEach((d) => lList.push({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }));
      lList.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      setLogs(lList);

      const aList: AdminMember[] = [];
      aSnap.forEach((d) => aList.push({ id: d.id, ...(d.data() as Omit<AdminMember, 'id'>) }));
      setAdmins(aList);
    } catch (err) {
      console.error('Admin load error:', err);
      showToast('Sebagian data admin gagal dimuat.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [authReady, isAdmin, showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Real-time listeners for incoming live chat sessions & online/offline status
  useEffect(() => {
    if (!authReady || !isAdmin) return;
    const unsubSessions = onSnapshot(
      query(collection(db, 'chat_sessions'), orderBy('updatedAt', 'desc'), limit(100)),
      (snap) => {
        const list: ChatSession[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<ChatSession, 'id'>) }));
        setChatSessions(list);
      },
      (err) => {
        console.warn('Gagal memantau sesi live chat:', err);
      },
    );
    const unsubChatSettings = onSnapshot(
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
      () => {},
    );
    return () => {
      unsubSessions();
      unsubChatSettings();
    };
  }, [authReady, isAdmin]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6FBF7] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#15B853]" />
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#F6FBF7] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white comic-card rounded-3xl p-7 text-center">
          <ShieldAlert className="w-12 h-12 mx-auto text-rose-600" />
          <h1 className="mt-3 font-display text-2xl font-bold text-[#0C331D]">Akses Terbatas</h1>
          <p className="mt-2 text-sm text-[#4A6B57]">
            Halaman /admin hanya dapat diakses oleh Admin atau Super Admin terverifikasi MAINBLOX.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate({ page: 'home' })}
              className="comic-btn rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#0C331D]"
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'login' })}
              className="comic-btn rounded-full bg-[#15B853] px-5 py-2.5 text-sm font-bold text-white"
            >
              Login Admin
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalChatUnread = chatSessions.reduce((acc, s) => acc + (s.adminUnreadCount || 0), 0);

  const sidebarItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'livechat', label: 'Live Chat', icon: MessageCircle, badge: totalChatUnread },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'banners', label: 'Homepage Banners', icon: ImageIcon },
    { id: 'settings', label: 'Website Settings', icon: Settings },
    { id: 'logs', label: 'Activity Logs', icon: Activity },
    { id: 'admins', label: 'Admin Management', icon: ShieldCheck },
  ];

  const handleSelectTab = (t: AdminTab) => {
    setTab(t);
    setMobileMenu(false);
  };

  const SidebarContent = (
    <div className="flex flex-col h-full p-4">
      <div className="flex items-center gap-2.5 pb-4 border-b-2 border-[#E9FAEF]">
        <MainbloxLogo className="w-9 h-9" />
        <div className="min-w-0">
          <p className="font-display text-lg font-bold text-[#15B853] leading-none">MAINBLOX</p>
          <p className="text-[11px] font-bold text-[#0C331D] mt-0.5 truncate">
            {isOwner ? 'Owner · Super Admin' : isSuperAdmin ? 'Super Admin' : 'Admin Panel'}
          </p>
        </div>
      </div>

      <nav className="mt-4 flex-1 space-y-1 overflow-y-auto">
        {sidebarItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold transition-colors text-left cursor-pointer ${
                active
                  ? 'bg-[#0C331D] text-white'
                  : 'text-[#2D503B] hover:bg-[#E9FAEF] hover:text-[#0C331D]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F9DC3B]' : 'text-[#15B853]'}`} />
              <span className="truncate flex-1">{item.label}</span>
              {Boolean(item.badge && item.badge > 0) && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                  {item.badge! > 99 ? '99+' : item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-4 pt-4 border-t-2 border-[#E9FAEF] space-y-1.5">
        <button
          type="button"
          onClick={() => navigate({ page: 'home' })}
          className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-[#0C331D] hover:bg-[#E9FAEF] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Lihat Toko
        </button>
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate({ page: 'home' });
          }}
          className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
        >
          <LogOut className="w-4 h-4" /> Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F6FBF7] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 bg-white border-r-[3px] border-[#0C331D] shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="absolute inset-0 bg-[#0C331D]/55" onClick={() => setMobileMenu(false)} />
          <aside className="relative w-64 max-w-[82vw] bg-white border-r-[3px] border-[#0C331D] h-full shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenu(false)}
              className="absolute top-3 right-3 w-8 h-8 rounded-full border-2 border-[#0C331D] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 bg-white border-b-[2.5px] border-[#0C331D] px-4 h-14 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMobileMenu(true)}
            className="comic-btn w-9 h-9 rounded-xl bg-white flex items-center justify-center"
            aria-label="Menu Admin"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display font-bold text-lg text-[#0C331D]">Admin MAINBLOX</span>
          <button
            type="button"
            onClick={() => navigate({ page: 'home' })}
            className="text-xs font-bold text-[#15B853]"
          >
            Toko
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {loading ? (
            <div className="py-20 text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#15B853]" />
              <p className="mt-2 text-sm font-semibold text-[#4A6B57]">Memuat data dashboard...</p>
            </div>
          ) : tab === 'overview' ? (
            <AdminOverview
              orders={orders}
              customers={customers}
              totalProducts={products.length}
              activeProducts={products.filter((p) => p.isActive).length}
            />
          ) : tab === 'products' ? (
            <AdminProducts products={products} costPrices={costPrices} categories={categories} onRefresh={loadAll} />
          ) : tab === 'categories' ? (
            <AdminCategories categories={categories} onRefresh={loadAll} />
          ) : tab === 'orders' ? (
            <AdminOrders mode="orders" orders={orders} payments={payments} onRefresh={loadAll} />
          ) : tab === 'payments' ? (
            <AdminOrders mode="payments" orders={orders} payments={payments} onRefresh={loadAll} />
          ) : tab === 'livechat' ? (
            <AdminLiveChat sessions={chatSessions} chatSettings={chatSettings} />
          ) : tab === 'customers' ? (
            <AdminCustomers customers={customers} />
          ) : tab === 'banners' ? (
            <AdminBanners banners={banners} onRefresh={loadAll} />
          ) : tab === 'settings' ? (
            <AdminSettings />
          ) : tab === 'logs' ? (
            <AdminLogs logs={logs} />
          ) : (
            <AdminManagement admins={admins} onRefresh={loadAll} />
          )}
        </main>
      </div>
    </div>
  );
}
