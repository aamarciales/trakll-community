import {
  Activity,
  CreditCard,
  FileText,
  LineChart,
  type LucideIcon,
  Receipt,
  ScrollText,
  Search,
  Settings,
  Shield,
  Target,
  UsersRound,
  FileUp,
  ListChecks,
} from "lucide-react";
import type { UiMessages } from "../../../../lib/i18n";

const FINANCE = "/finance";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export interface NavSection {
  label: string;
  items: NavItem[];
}

export function getFinanceNavSections(
  t: UiMessages,
  opts?: { titheEnabled?: boolean },
): NavSection[] {
  const n = t.finance.nav;
  const titheEnabled = opts?.titheEnabled ?? false;
  const commitmentItems: NavItem[] = [
    ...(titheEnabled
      ? [{ to: `${FINANCE}/tithe`, label: n.tithe, icon: Shield }]
      : []),
    { to: `${FINANCE}/goals`, label: n.goals, icon: Target },
    { to: `${FINANCE}/debts`, label: n.debts, icon: CreditCard },
    { to: `${FINANCE}/shared`, label: n.shared, icon: UsersRound },
    { to: `${FINANCE}/taxes`, label: n.taxes, icon: FileText },
  ];
  return [
    {
      label: n.overview,
      items: [
        { to: FINANCE, label: n.dashboard, icon: Activity, end: true },
        { to: `${FINANCE}/transactions`, label: n.transactions, icon: Receipt },
        { to: `${FINANCE}/invoices`, label: n.invoices, icon: ScrollText },
        { to: `${FINANCE}/import`, label: n.import, icon: FileUp },
        {
          to: `${FINANCE}/reconciliation`,
          label: n.reconciliation,
          icon: ListChecks,
        },
      ],
    },
    {
      label: n.insights,
      items: [
        { to: `${FINANCE}/categories`, label: n.categories, icon: LineChart },
        { to: `${FINANCE}/insights`, label: n.insightsPage, icon: Search },
        { to: `${FINANCE}/reports`, label: n.reports, icon: FileText },
      ],
    },
    {
      label: n.commitments,
      items: commitmentItems,
    },
    {
      label: n.settings,
      items: [{ to: `${FINANCE}/settings`, label: n.settings, icon: Settings }],
    },
  ];
}

export function getPrimaryMobileTabs(t: UiMessages): NavItem[] {
  const n = t.finance.nav;
  return [
    { to: FINANCE, label: n.dashboard, icon: Activity, end: true },
    { to: `${FINANCE}/transactions`, label: n.transactions, icon: Receipt },
    { to: `${FINANCE}/invoices`, label: n.invoices, icon: ScrollText },
  ];
}

export function getMobileMenuLinks(
  t: UiMessages,
  opts?: { titheEnabled?: boolean },
): NavItem[] {
  const primaryPaths = new Set(getPrimaryMobileTabs(t).map((tab) => tab.to));
  return getFinanceNavSections(t, opts).flatMap((s) =>
    s.items.filter((item) => !primaryPaths.has(item.to)),
  );
}
