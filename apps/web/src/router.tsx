import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { AppLayout } from "./App";
import { PrimarySuiteHome } from "./components/PrimarySuiteHome";
import { RouteErrorPage } from "./components/RouteErrorPage";
import { FocoPage } from "./features/foco/FocoPage";
import { SuiteOnboardingPage } from "./features/onboarding/SuiteOnboardingPage";
import { LogPage } from "./features/log/LogPage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { ClientsPage } from "./features/clients/ClientsPage";
import { ClientDetailPage } from "./features/clients/ClientDetailPage";
import { ProjectsPage } from "./features/projects/ProjectsPage";
import { ProjectDetailPage } from "./features/projects/ProjectDetailPage";
import { InvoicesPage } from "./features/invoices/InvoicesPage";
import { InvoiceDetailPage } from "./features/invoices/InvoiceDetailPage";
import { GoalsPage } from "./features/goals/GoalsPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { DesktopAuthCallbackPage } from "./features/auth/DesktopAuthCallbackPage";
import { DesktopAuthCompletePage } from "./features/auth/DesktopAuthCompletePage";

const FinanceLayout = lazy(() =>
  import("./features/finance/FinanceLayout").then((m) => ({
    default: m.FinanceLayout,
  })),
);
const FinanceDashboard = lazy(
  () => import("./features/finance/pages/Dashboard"),
);
const FinanceTransactions = lazy(
  () => import("./features/finance/pages/Transactions"),
);
const FinanceInvoices = lazy(() => import("./features/finance/pages/Invoices"));
const FinanceImport = lazy(() => import("./features/finance/pages/Import"));
const FinanceReconciliation = lazy(
  () => import("./features/finance/pages/Reconciliation"),
);
const FinanceCategories = lazy(
  () => import("./features/finance/pages/Categories"),
);
const FinanceTithe = lazy(() => import("./features/finance/pages/Tithe"));
const FinanceGoals = lazy(() => import("./features/finance/pages/Goals"));
const FinanceDebts = lazy(() => import("./features/finance/pages/Debts"));
const FinanceShared = lazy(
  () => import("./features/finance/pages/SharedExpenses"),
);
const FinanceTaxes = lazy(() => import("./features/finance/pages/Taxes"));
const FinanceInsights = lazy(() => import("./features/finance/pages/Insights"));
const FinanceReports = lazy(() => import("./features/finance/pages/Reports"));
const FinanceSettings = lazy(() => import("./features/finance/pages/Settings"));

export const router = createBrowserRouter([
  { path: "/desktop-auth/callback", element: <DesktopAuthCallbackPage /> },
  { path: "/desktop-auth/complete", element: <DesktopAuthCompletePage /> },
  { path: "/onboarding", element: <SuiteOnboardingPage /> },
  {
    path: "/",
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <PrimarySuiteHome /> },
      { path: "today", element: <FocoPage /> },
      { path: "goals", element: <GoalsPage /> },
      { path: "log", element: <LogPage /> },
      { path: "settings", element: <SettingsPage /> },
      { path: "clients", element: <ClientsPage /> },
      { path: "clients/:id", element: <ClientDetailPage /> },
      { path: "projects", element: <ProjectsPage /> },
      { path: "projects/:id", element: <ProjectDetailPage /> },
      { path: "invoices", element: <InvoicesPage /> },
      { path: "invoices/:id", element: <InvoiceDetailPage /> },
      { path: "dashboard", element: <DashboardPage /> },
    ],
  },
  {
    path: "/finance",
    element: <FinanceLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <FinanceDashboard /> },
      { path: "transactions", element: <FinanceTransactions /> },
      { path: "invoices", element: <FinanceInvoices /> },
      {
        path: "invoices/:id",
        element: <Navigate to="/finance/invoices" replace />,
      },
      { path: "import", element: <FinanceImport /> },
      { path: "reconciliation", element: <FinanceReconciliation /> },
      { path: "categories", element: <FinanceCategories /> },
      { path: "tithe", element: <FinanceTithe /> },
      { path: "goals", element: <FinanceGoals /> },
      { path: "debts", element: <FinanceDebts /> },
      { path: "shared", element: <FinanceShared /> },
      { path: "taxes", element: <FinanceTaxes /> },
      { path: "insights", element: <FinanceInsights /> },
      { path: "reports", element: <FinanceReports /> },
      { path: "settings", element: <FinanceSettings /> },
      { path: "*", element: <Navigate to="/finance" replace /> },
    ],
  },
]);
