import { Segmented } from "@finance/components/common/Segmented";
import type { TabFilter } from "@finance/hooks/useTransactions";
import { useT } from "../../../../lib/i18n";

interface TxTabsProps {
  value: TabFilter;
  onChange: (value: TabFilter) => void;
}

export function TxTabs({ value, onChange }: TxTabsProps) {
  const f = useT().finance;
  const TABS: { value: TabFilter; label: string }[] = [
    { value: "all", label: f.transactions.tabs.all },
    { value: "inflow", label: f.transactions.tabs.credits },
    { value: "outflow", label: f.transactions.tabs.debits },
    { value: "recurring", label: f.transactions.tabs.recurring },
  ];

  return (
    <Segmented
      value={value}
      onChange={(id) => onChange(id as TabFilter)}
      options={TABS.map((tab) => ({ id: tab.value, label: tab.label }))}
    />
  );
}
