import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { AuthProvider } from './context/AuthContext';
import { StoreProvider } from './context/StoreContext';
import { ToastProvider } from './context/ToastContext';
import { AccountPage } from './pages/AccountPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { CatalogPage } from './pages/CatalogPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { HowToOrderPage } from './pages/HowToOrderPage';
import { LegalPage } from './pages/LegalPage';
import { PaymentPage } from './pages/PaymentPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import type { AppRoute } from './types';

function pathToRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin') return { page: 'admin', tab: 'overview' };
  if (clean === '/catalog' || clean === '/katalog') return { page: 'catalog' };
  if (clean === '/how-to-order' || clean === '/cara-order') return { page: 'how-to-order' };
  if (clean === '/track' || clean === '/lacak') return { page: 'track' };
  if (clean === '/login' || clean === '/masuk') return { page: 'login' };
  if (clean === '/register' || clean === '/daftar') return { page: 'register' };
  if (clean === '/forgot-password') return { page: 'forgot-password' };
  if (clean === '/account' || clean === '/akun') return { page: 'account' };
  if (clean === '/terms') return { page: 'terms' };
  if (clean === '/privacy') return { page: 'privacy' };
  if (clean.startsWith('/checkout/')) {
    const productId = decodeURIComponent(clean.slice('/checkout/'.length));
    if (productId) return { page: 'checkout', productId };
  }
  return { page: 'home' };
}

function routeToPath(route: AppRoute): string {
  switch (route.page) {
    case 'home': return '/';
    case 'catalog': return '/catalog';
    case 'how-to-order': return '/how-to-order';
    case 'track': return '/track';
    case 'login': return '/login';
    case 'register': return '/register';
    case 'forgot-password': return '/forgot-password';
    case 'account': return '/account';
    case 'terms': return '/terms';
    case 'privacy': return '/privacy';
    case 'admin': return '/admin';
    case 'checkout': return `/checkout/${encodeURIComponent(route.productId)}`;
    // Never expose raw guest accessCode in URL!
    case 'payment': return `/payment/${encodeURIComponent(route.orderId)}`;
  }
}

function MainApp() {
  const [route, setRoute] = useState<AppRoute>(() => pathToRoute(window.location.pathname));
  const homeSearchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onPop = () => setRoute(pathToRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    const nextPath = routeToPath(next);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleQuickSearch = useCallback(() => {
    if (route.page === 'home' && homeSearchRef.current) {
      homeSearchRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      homeSearchRef.current.focus();
    } else {
      navigate({ page: 'home' });
      setTimeout(() => homeSearchRef.current?.focus(), 200);
    }
  }, [route.page, navigate]);

  if (route.page === 'admin') {
    return <AdminDashboard initialTab={route.tab} navigate={navigate} />;
  }

  return (
    <Layout route={route} navigate={navigate} onQuickSearch={handleQuickSearch}>
      {route.page === 'home' && <HomePage navigate={navigate} searchInputRef={homeSearchRef} />}
      {route.page === 'catalog' && <CatalogPage navigate={navigate} />}
      {route.page === 'how-to-order' && <HowToOrderPage navigate={navigate} />}
      {route.page === 'track' && <TrackOrderPage navigate={navigate} />}
      {route.page === 'login' && <LoginPage navigate={navigate} />}
      {route.page === 'register' && <RegisterPage navigate={navigate} />}
      {route.page === 'forgot-password' && <ForgotPasswordPage navigate={navigate} />}
      {route.page === 'account' && <AccountPage navigate={navigate} />}
      {route.page === 'terms' && <LegalPage type="terms" navigate={navigate} />}
      {route.page === 'privacy' && <LegalPage type="privacy" navigate={navigate} />}
      {route.page === 'checkout' && <CheckoutPage productId={route.productId} navigate={navigate} />}
      {route.page === 'payment' && (
        <PaymentPage
          orderId={route.orderId}
          tokenHash={route.tokenHash}
          accessCode={route.accessCode}
          navigate={navigate}
        />
      )}
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <StoreProvider>
            <MainApp />
          </StoreProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
