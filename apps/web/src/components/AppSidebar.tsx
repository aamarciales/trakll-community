import { NavLink, useNavigate } from "react-router-dom";
import { Plus, Timer } from "lucide-react";
import { useUser } from "@clerk/react";
import { getNavItems } from "./AppNav";
import { SuiteSwitch } from "./SuiteSwitch";
import { useClients } from "../features/clients/hooks/useClients";
import { t } from "../lib/i18n";

const CLIENT_DOT_COLORS = [
  "#C96442",
  "#B07F2A",
  "#3D9A70",
  "#8B6DD0",
  "#5E8B68",
];

function clientDotColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++)
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return CLIENT_DOT_COLORS[Math.abs(hash) % CLIENT_DOT_COLORS.length]!;
}

export function AppSidebar() {
  const { data: clients = [] } = useClients();
  const { user } = useUser();
  const navigate = useNavigate();
  const activeClients = clients.filter((c) => c.archivedAt == null).slice(0, 5);

  const displayName =
    user?.fullName ??
    user?.primaryEmailAddress?.emailAddress?.split("@")[0] ??
    "Usuario";
  const email = user?.primaryEmailAddress?.emailAddress ?? "";

  return (
    <aside className="tf-side no-print hidden lg:flex" aria-label={t.nav.main}>
      <SuiteSwitch className="mb-3 w-full" />

      <div className="tf-brand">
        <div className="mark">
          <Timer
            width={17}
            height={17}
            color="#fff"
            strokeWidth={2.1}
            aria-hidden
          />
        </div>
        <span className="name">{t.brand}</span>
      </div>

      <nav className="tf-nav">
        {getNavItems().map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => (isActive ? "on" : undefined)}
            >
              <Icon
                className="ic h-[18px] w-[18px] shrink-0"
                strokeWidth={1.9}
                aria-hidden
              />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <button
        type="button"
        className="tf-newproj hover lift"
        onClick={() => navigate("/projects", { state: { create: true } })}
      >
        <Plus width={15} height={15} strokeWidth={2.2} aria-hidden />
        {t.foco.newProject}
      </button>

      <div className="tf-divider" />

      <div className="tf-clients min-h-0 flex-1 overflow-y-auto scroll">
        <span className="eyebrow">{t.nav.clients}</span>
        {activeClients.map((client) => (
          <NavLink key={client.id} to={`/clients`} className="hover">
            <span
              className="dot"
              style={{ background: clientDotColor(client.name) }}
              aria-hidden
            />
            {client.name}
          </NavLink>
        ))}
      </div>

      <div className="tf-spacer" />

      <button
        type="button"
        className="tf-profile hover w-full text-left"
        onClick={() => navigate("/settings")}
      >
        {user?.imageUrl ? (
          <img src={user.imageUrl} alt="" />
        ) : (
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-2)] text-sm font-bold"
            aria-hidden
          >
            {displayName.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <div className="nm">{displayName}</div>
          {email ? <div className="em">{email}</div> : null}
        </div>
      </button>
    </aside>
  );
}
