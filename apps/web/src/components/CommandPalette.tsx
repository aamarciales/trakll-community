import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  Clock,
  FileText,
  FolderKanban,
  Settings,
  Target,
  Timer,
  Users,
} from "lucide-react";
import { isTitheFeatureEnabled, isSuiteEnabled } from "@timeflow/shared";
import { useSettings as useFinanceSettings } from "../features/finance/hooks/useSettings";
import { useAppSettings } from "../features/settings/hooks/useSettings";
import { useClients } from "../features/clients/hooks/useClients";
import { useProjects } from "../features/projects/hooks/useProjects";
import { getFinanceNavSections } from "../features/finance/components/layout/nav-items";
import { useT } from "../lib/i18n";

type CommandItem = {
  id: string;
  label: string;
  hint?: string;
  icon: typeof Timer;
  action: () => void;
};

type CommandPaletteContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const CommandPaletteContext = createContext<CommandPaletteContextValue | null>(
  null,
);

const NAV_PATHS: Record<string, string> = {
  "nav-home": "/today",
  "nav-goals": "/goals",
  "nav-projects": "/projects",
  "nav-log": "/log",
  "nav-invoices": "/invoices",
  "nav-clients": "/clients",
  "nav-settings": "/settings",
};

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (window.matchMedia("(max-width: 1023px)").matches) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <CommandPaletteContext.Provider value={{ open, setOpen }}>
      {children}
      <CommandPaletteDialog open={open} onClose={() => setOpen(false)} />
    </CommandPaletteContext.Provider>
  );
}

export function useCommandPalette() {
  const ctx = useContext(CommandPaletteContext);
  if (!ctx)
    throw new Error(
      "useCommandPalette must be used within CommandPaletteProvider",
    );
  return ctx;
}

export function useOpenCommandPalette() {
  const { setOpen } = useCommandPalette();
  return useCallback(() => setOpen(true), [setOpen]);
}

function CommandPaletteDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const navigate = useNavigate();
  const { data: projects = [] } = useProjects();
  const { data: clients = [] } = useClients();
  const { settings: financeSettings } = useFinanceSettings();
  const appSettings = useAppSettings();
  const trakEnabled = isSuiteEnabled(appSettings, "trak");
  const financeEnabled = isSuiteEnabled(appSettings, "finance");
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const titheEnabled = isTitheFeatureEnabled(financeSettings?.titheConfig);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const financeHint = t.command.financeHint;

    const navCommands: Omit<CommandItem, "action">[] = [
      ...(trakEnabled
        ? [
            { id: "nav-home", label: t.nav.trakll, icon: Timer },
            { id: "nav-goals", label: t.nav.goals, icon: Target },
            { id: "nav-projects", label: t.nav.projects, icon: FolderKanban },
            { id: "nav-log", label: t.nav.log, icon: Clock },
            { id: "nav-invoices", label: t.nav.invoices, icon: FileText },
            { id: "nav-clients", label: t.nav.clients, icon: Users },
            { id: "nav-settings", label: t.settings.title, icon: Settings },
          ]
        : []),
    ];

    const list: CommandItem[] = navCommands.map((cmd) => ({
      ...cmd,
      action: () => {
        navigate(NAV_PATHS[cmd.id] ?? "/");
        onClose();
      },
    }));

    if (financeEnabled) {
      for (const route of getFinanceNavSections(t, { titheEnabled }).flatMap(
        (section) => section.items,
      )) {
        list.push({
          id: route.to,
          label: route.label,
          hint: financeHint,
          icon: route.icon,
          action: () => {
            navigate(route.to);
            onClose();
          },
        });
      }
    }

    for (const p of projects) {
      if (!trakEnabled || p.archivedAt != null) continue;
      list.push({
        id: `project-${p.id}`,
        label: p.name,
        hint: p.clientName,
        icon: FolderKanban,
        action: () => {
          navigate(`/projects/${p.id}`);
          onClose();
        },
      });
    }

    for (const c of clients) {
      if (!trakEnabled) continue;
      list.push({
        id: `client-${c.id}`,
        label: c.name,
        hint: t.nav.clients,
        icon: Users,
        action: () => {
          navigate(`/clients/${c.id}`);
          onClose();
        },
      });
    }

    if (!q) return list;
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint?.toLowerCase().includes(q),
    );
  }, [
    clients,
    financeEnabled,
    navigate,
    onClose,
    projects,
    query,
    t,
    titheEnabled,
    trakEnabled,
  ]);

  if (!open) return null;

  return createPortal(
    <div
      className="command-palette-overlay no-print"
      role="dialog"
      aria-modal="true"
      aria-label={t.foco.search}
      onClick={onClose}
    >
      <div
        className="command-palette card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="command-palette-input-wrap">
          <svg
            viewBox="0 0 24 24"
            width={16}
            height={16}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden
          >
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.5 15.5L20 20" />
          </svg>
          <input
            ref={inputRef}
            className="command-palette-input"
            placeholder={t.command.placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && items[0]) {
                e.preventDefault();
                items[0].action();
              }
            }}
          />
          <span className="kbd">esc</span>
        </div>
        <ul className="command-palette-list scroll">
          {items.length === 0 ? (
            <li className="command-palette-empty">{t.command.empty}</li>
          ) : (
            items.slice(0, 12).map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className="command-palette-item hover"
                    onClick={item.action}
                  >
                    <Icon className="h-4 w-4 shrink-0 stroke-[2]" aria-hidden />
                    <span className="min-w-0 flex-1 truncate font-semibold">
                      {item.label}
                    </span>
                    {item.hint ? (
                      <span className="truncate text-xs text-[var(--ink-3)]">
                        {item.hint}
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
