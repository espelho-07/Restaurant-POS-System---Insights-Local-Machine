import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { RestaurantDataProvider } from "@/lib/restaurantData";
import { AuthProvider, ProtectedRoute, PublicRoute, type AppRole } from "@/components/AuthProvider";
import { CacheBuster } from "@/components/CacheBuster";
import Index from "./pages/Index";
import Dashboard from "./pages/Dashboard";
import MenuIntelligence from "./pages/MenuIntelligence";
import ComboEngine from "./pages/ComboEngine";
import Insights from "./pages/Insights";
import RestaurantSetup from "./pages/RestaurantSetup";
import OrdersSimulation from "./pages/OrdersSimulation";
import Orders from "./pages/Orders";
import NotFound from "./pages/NotFound";
import ComingSoon from "./pages/ComingSoon";
import ContributionMargin from "./pages/ContributionMargin";
import ItemProfitability from "./pages/ItemProfitability";
import SalesVelocity from "./pages/SalesVelocity";
import HiddenStars from "./pages/HiddenStars";
import LowMarginRisk from "./pages/LowMarginRisk";
import SmartUpsell from "./pages/SmartUpsell";
import PriceOptimization from "./pages/PriceOptimization";
import PlatformSettings from "./pages/PlatformSettings";
import Login from "./pages/Login";
import TableOrder from "./pages/TableOrder";
import KitchenDashboard from "./pages/KitchenDashboard";
import StaffManagement from "./pages/StaffManagement";
import StaffPortal from "./pages/StaffPortal";
import Inventory from "./pages/Inventory";
import Cleaning from "./pages/Cleaning";
import Cashier from "./pages/Cashier";
import Operations from "./pages/Operations";
import ActivityLog from "./pages/ActivityLog";
import { ScrollToTop } from "./components/ScrollToTop";

const queryClient = new QueryClient();

const ProtectedPage = ({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: AppRole[];
}) => (
  <ProtectedRoute roles={roles}>{children}</ProtectedRoute>
);

const PublicPage = ({ children }: { children: React.ReactNode }) => (
  <PublicRoute>{children}</PublicRoute>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <CacheBuster />
    <AuthProvider>
      <RestaurantDataProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <ScrollToTop />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<ProtectedPage roles={["admin"]}><Index /></ProtectedPage>} />

              <Route path="/login" element={<PublicPage><Login /></PublicPage>} />
              <Route path="/table/:tableId" element={<TableOrder />} />

              <Route path="/dashboard" element={<ProtectedPage roles={["admin", "manager"]}><Dashboard /></ProtectedPage>} />
              <Route path="/operations" element={<ProtectedPage roles={["admin", "manager", "waiter", "kitchen", "cashier"]}><Operations /></ProtectedPage>} />
              <Route path="/activity" element={<ProtectedPage roles={["admin", "manager", "waiter", "kitchen", "cashier"]}><ActivityLog /></ProtectedPage>} />
              <Route path="/setup" element={<ProtectedPage roles={["admin"]}><RestaurantSetup /></ProtectedPage>} />
              <Route path="/menu" element={<ProtectedPage roles={["admin"]}><MenuIntelligence /></ProtectedPage>} />
              <Route path="/pos" element={<ProtectedPage roles={["admin", "waiter", "manager"]}><OrdersSimulation /></ProtectedPage>} />
              <Route path="/waiter" element={<ProtectedPage roles={["admin", "waiter", "manager"]}><OrdersSimulation /></ProtectedPage>} />
              <Route path="/kitchen" element={<ProtectedPage roles={["admin", "kitchen", "manager"]}><KitchenDashboard /></ProtectedPage>} />
              <Route path="/staff" element={<ProtectedPage roles={["admin"]}><StaffManagement /></ProtectedPage>} />
              <Route path="/staff-portal" element={<ProtectedPage><StaffPortal /></ProtectedPage>} />
              <Route path="/inventory" element={<ProtectedPage roles={["admin", "manager", "inventory", "kitchen"]}><Inventory /></ProtectedPage>} />
              <Route path="/cleaning" element={<ProtectedPage roles={["admin", "manager", "cleaning"]}><Cleaning /></ProtectedPage>} />
              <Route path="/cashier" element={<ProtectedPage roles={["admin", "manager", "cashier"]}><Cashier /></ProtectedPage>} />
              <Route path="/orders" element={<ProtectedPage roles={["admin", "manager"]}><Orders /></ProtectedPage>} />
              <Route path="/combos" element={<ProtectedPage roles={["admin"]}><ComboEngine /></ProtectedPage>} />
              <Route path="/insights" element={<ProtectedPage roles={["admin"]}><Insights /></ProtectedPage>} />

              <Route path="/contribution-margin" element={<ProtectedPage roles={["admin"]}><ContributionMargin /></ProtectedPage>} />
              <Route path="/item-profitability" element={<ProtectedPage roles={["admin"]}><ItemProfitability /></ProtectedPage>} />
              <Route path="/sales-velocity" element={<ProtectedPage roles={["admin"]}><SalesVelocity /></ProtectedPage>} />
              <Route path="/hidden-stars" element={<ProtectedPage roles={["admin"]}><HiddenStars /></ProtectedPage>} />
              <Route path="/low-margin-risk" element={<ProtectedPage roles={["admin"]}><LowMarginRisk /></ProtectedPage>} />
              <Route path="/smart-upsell" element={<ProtectedPage roles={["admin"]}><SmartUpsell /></ProtectedPage>} />
              <Route path="/price-optimization" element={<ProtectedPage roles={["admin"]}><PriceOptimization /></ProtectedPage>} />
              <Route path="/platform-settings" element={<ProtectedPage roles={["admin"]}><PlatformSettings /></ProtectedPage>} />
              <Route path="/coming-soon" element={<ProtectedPage roles={["admin"]}><ComingSoon /></ProtectedPage>} />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </RestaurantDataProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
