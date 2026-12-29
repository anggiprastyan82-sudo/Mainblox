import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDateShortID, formatNumber, formatRupiah, ORDER_STATUS_LABELS_ID } from '../../lib/format';
import type { OrderRecord, OrderStatus, UserProfile } from '../../types';

interface AdminOverviewProps {
  orders: OrderRecord[];
  customers: UserProfile[];
  totalProducts: number;
  activeProducts: number;
}

const PIE_COLORS = ['#15B853', '#F9DC3B', '#0C331D', '#38BDF8', '#FB7185', '#94A3B8', '#14B8A6'];

export function AdminOverview({
  orders,
  customers,
  totalProducts,
  activeProducts,
}: AdminOverviewProps) {
  const stats = useMemo(() => {
    const now = new Date();
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now);
    const monthStr = todayStr.slice(0, 7);

    let guestOrders = 0;
    let registeredOrders = 0;
    let pendingPayments = 0;
    let completedOrders = 0;
    let verifiedRevenue = 0;
    let dailyRevenue = 0;
    let monthlyRevenue = 0;

    const dailyMap = new Map<string, number>();
    const monthlyMap = new Map<string, number>();
    const productMap = new Map<string, { name: string; count: number; revenue: number }>();
    const statusMap = new Map<OrderStatus, number>();

    orders.forEach((o) => {
      if (o.customerType === 'guest') guestOrders += 1;
      else registeredOrders += 1;

      if (o.paymentStatus === 'waiting_payment' || o.paymentStatus === 'proof_submitted' || o.paymentStatus === 'under_review') {
        pendingPayments += 1;
      }
      if (o.orderStatus === 'completed') completedOrders += 1;

      statusMap.set(o.orderStatus, (statusMap.get(o.orderStatus) || 0) + 1);

      const isVerified = o.paymentStatus === 'approved' || o.orderStatus === 'paid' || o.orderStatus === 'processing' || o.orderStatus === 'completed';
      const createdDate = o.createdAt?.toDate?.();
      if (createdDate && isVerified) {
        const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(createdDate);
        const monthKey = dayKey.slice(0, 7);
        verifiedRevenue += o.priceSnapshot;
        if (dayKey === todayStr) dailyRevenue += o.priceSnapshot;
        if (monthKey === monthStr) monthlyRevenue += o.priceSnapshot;

        const labelDay = formatDateShortID(createdDate);
        dailyMap.set(labelDay, (dailyMap.get(labelDay) || 0) + o.priceSnapshot);
        monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + o.priceSnapshot);

        const prev = productMap.get(o.productNameSnapshot) || {
          name: o.productNameSnapshot,
          count: 0,
          revenue: 0,
        };
        prev.count += 1;
        prev.revenue += o.priceSnapshot;
        productMap.set(o.productNameSnapshot, prev);
      }
    });

    const dailyData = Array.from(dailyMap.entries()).slice(-14).map(([date, total]) => ({ date, total }));
    const monthlyData = Array.from(monthlyMap.entries()).sort().slice(-12).map(([month, total]) => ({ month, total }));
    const productData = Array.from(productMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
    const statusData = Array.from(statusMap.entries()).map(([status, value]) => ({
      name: ORDER_STATUS_LABELS_ID[status],
      value,
    }));

    return {
      guestOrders,
      registeredOrders,
      pendingPayments,
      completedOrders,
      verifiedRevenue,
      dailyRevenue,
      monthlyRevenue,
      dailyData,
      monthlyData,
      productData,
      statusData,
    };
  }, [orders]);

  const kpis = [
    { label: 'Total Pelanggan', value: formatNumber(customers.length), sub: 'Akun terdaftar' },
    { label: 'Pesanan Tamu', value: formatNumber(stats.guestOrders), sub: 'Tanpa registrasi' },
    { label: 'Pesanan Terdaftar', value: formatNumber(stats.registeredOrders), sub: 'Dari akun' },
    { label: 'Total Pesanan', value: formatNumber(orders.length), sub: `${activeProducts}/${totalProducts} produk aktif` },
    { label: 'Menunggu Verifikasi', value: formatNumber(stats.pendingPayments), sub: 'Belum disetujui' },
    { label: 'Pesanan Selesai', value: formatNumber(stats.completedOrders), sub: 'Completed' },
    { label: 'Pendapatan Terverifikasi', value: formatRupiah(stats.verifiedRevenue), sub: 'Total pembayaran sah', highlight: true },
    { label: 'Pendapatan Hari Ini', value: formatRupiah(stats.dailyRevenue), sub: 'Zona Asia/Jakarta' },
    { label: 'Pendapatan Bulan Ini', value: formatRupiah(stats.monthlyRevenue), sub: 'Bulan berjalan' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0C331D]">Ringkasan Dashboard</h1>
        <p className="text-xs sm:text-sm text-[#4A6B57]">
          Semua statistik dihitung langsung dari data Firestore asli.
        </p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className={`rounded-2xl p-4 sm:p-5 border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] ${
              kpi.highlight ? 'bg-[#E9FAEF]' : 'bg-white'
            }`}
          >
            <p className="text-xs font-bold text-[#4A6B57]">{kpi.label}</p>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-[#0C331D] tabular-nums">
              {kpi.value}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#4A6B57]">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Penjualan Harian (Terverifikasi)" empty={stats.dailyData.length === 0}>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={stats.dailyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E9FAEF" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#2D503B' }} />
              <YAxis tick={{ fontSize: 11, fill: '#2D503B' }} />
              <Tooltip formatter={(val) => formatRupiah(Number(val))} />
              <Bar dataKey="total" fill="#15B853" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Pendapatan Bulanan" empty={stats.monthlyData.length === 0}>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={stats.monthlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E9FAEF" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#2D503B' }} />
              <YAxis tick={{ fontSize: 11, fill: '#2D503B' }} />
              <Tooltip formatter={(val) => formatRupiah(Number(val))} />
              <Line type="monotone" dataKey="total" stroke="#0C331D" strokeWidth={3} dot={{ fill: '#F9DC3B', r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Performa Produk" empty={stats.productData.length === 0}>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={stats.productData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#E9FAEF" />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#2D503B' }} />
              <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11, fill: '#2D503B' }} />
              <Tooltip formatter={(val) => formatRupiah(Number(val))} />
              <Bar dataKey="revenue" fill="#0C331D" radius={[0, 8, 8, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Distribusi Status Pesanan" empty={stats.statusData.length === 0}>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={stats.statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                {stats.statusData.map((_, i) => (
                  <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}

function ChartCard({
  title,
  empty,
  children,
}: {
  title: string;
  empty: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-3xl border-[2.5px] border-[#0C331D] shadow-[0_3px_0_#0C331D] p-5">
      <h2 className="font-display text-lg font-bold text-[#0C331D]">{title}</h2>
      {empty ? (
        <div className="h-[220px] flex flex-col items-center justify-center text-center text-xs text-[#4A6B57]">
          <p className="font-bold text-[#0C331D]">Belum ada data transaksi</p>
          <p className="mt-1">Grafik akan muncul otomatis setelah ada pesanan masuk.</p>
        </div>
      ) : (
        <div className="mt-3">{children}</div>
      )}
    </div>
  );
}
