import { useState } from "react";
import { format, parseISO } from "date-fns";
import { useAuth } from "@clerk/react";
import { displayLocale } from "@finance/lib/locale";
import { Plus, Pencil, Trash2, Users, Link2, HandCoins } from "lucide-react";
import { PageHeader } from "@finance/components/layout/PageHeader";
import { EmptyState } from "@finance/components/common/EmptyState";
import { Money } from "@finance/components/common/Money";
import { Badge } from "@finance/components/common/Badge";
import { Button } from "@finance/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@finance/components/ui/alert-dialog";
import { ContactFormDialog } from "@finance/components/splits/ContactFormDialog";
import { SplitFormDialog } from "@finance/components/splits/SplitFormDialog";
import { ConnectionInviteDialog } from "@finance/components/shared-commitments/ConnectionInviteDialog";
import { SharedCommitmentFormDialog } from "@finance/components/shared-commitments/SharedCommitmentFormDialog";
import { ContributeCommitmentDialog } from "@finance/components/shared-commitments/ContributeCommitmentDialog";
import { useSplitContacts } from "@finance/hooks/useSplitContacts";
import { useSplits } from "@finance/hooks/useSplits";
import { useConnections } from "@finance/hooks/useConnections";
import { useSharedCommitments } from "@finance/hooks/useSharedCommitments";
import type { FinanceContact, SharedCommitment } from "@timeflow/shared";
import { useT, fmt } from "../../../lib/i18n";

export default function SharedExpensesPage() {
  const t = useT();
  const s = t.finance.splits;
  const sc = t.finance.sharedCommitments;
  const c = t.finance.common;
  const { userId } = useAuth();
  const {
    contacts,
    balances,
    loading: loadingContacts,
    addContact,
    updateContact,
    deleteContact,
  } = useSplitContacts();
  const {
    splits,
    loading: loadingSplits,
    createSplit,
    settleShare,
  } = useSplits();
  const {
    connections,
    connectedPeers,
    incoming,
    outgoing,
    loading: loadingConnections,
    invite,
    accept,
    decline,
    cancel,
  } = useConnections();
  const {
    commitments,
    loading: loadingCommitments,
    createCommitment,
    contribute,
    remove,
  } = useSharedCommitments();

  const [contactOpen, setContactOpen] = useState(false);
  const [editContact, setEditContact] = useState<FinanceContact | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FinanceContact | null>(null);
  const [splitOpen, setSplitOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [commitmentOpen, setCommitmentOpen] = useState(false);
  const [contributeTarget, setContributeTarget] =
    useState<SharedCommitment | null>(null);

  async function handleContactSubmit(data: {
    name: string;
    email?: string;
    notes?: string;
  }) {
    if (editContact) {
      await updateContact.mutateAsync({ id: editContact.id, body: data });
      setEditContact(null);
    } else {
      await addContact.mutateAsync(data);
    }
  }

  async function handleDeleteContact() {
    if (!deleteTarget) return;
    await deleteContact.mutateAsync(deleteTarget.id);
    setDeleteTarget(null);
  }

  const loading =
    loadingContacts ||
    loadingSplits ||
    loadingConnections ||
    loadingCommitments;

  const accepted = connections.filter(
    (x) => x.status === "accepted" && x.direction === "connected",
  );

  return (
    <>
      <PageHeader
        title={s.title}
        subtitle={s.subtitle}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setInviteOpen(true)}>
              <Link2 className="mr-1 h-4 w-4" />
              {sc.newInvite}
            </Button>
            <Button variant="outline" onClick={() => setContactOpen(true)}>
              <Plus className="mr-1 h-4 w-4" />
              {s.newContact}
            </Button>
            <Button
              onClick={() => setSplitOpen(true)}
              disabled={contacts.length === 0}
            >
              <Plus className="mr-1 h-4 w-4" />
              {s.newSplit}
            </Button>
          </div>
        }
      />

      <section className="mb-6 pt-panel p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[15px] font-medium">{sc.connections}</h2>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setCommitmentOpen(true)}
            disabled={connectedPeers.length === 0}
          >
            <HandCoins className="mr-1 h-4 w-4" />
            {sc.newCommitment}
          </Button>
        </div>

        {loadingConnections ? (
          <p className="text-sm text-text-muted">{c.loading}</p>
        ) : connections.length === 0 ? (
          <EmptyState
            icon={<Link2 className="h-8 w-8" />}
            title={sc.noConnections}
            description={sc.noConnectionsHint}
            action={
              <Button size="sm" onClick={() => setInviteOpen(true)}>
                {sc.newInvite}
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {incoming.length > 0 ? (
              <div>
                <h3 className="mb-2 text-sm font-medium text-text-muted">
                  {sc.incoming}
                </h3>
                <ul className="space-y-2">
                  {incoming.map((row) => (
                    <li
                      key={row.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2"
                    >
                      <span className="text-sm">{row.displayName}</span>
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          onClick={() => accept.mutate(row.id)}
                          disabled={accept.isPending}
                        >
                          {sc.accept}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => decline.mutate(row.id)}
                          disabled={decline.isPending}
                        >
                          {sc.decline}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {outgoing.length > 0 ? (
              <div>
                <h3 className="mb-2 text-sm font-medium text-text-muted">
                  {sc.outgoing}
                </h3>
                <ul className="space-y-2">
                  {outgoing.map((row) => (
                    <li
                      key={row.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2"
                    >
                      <span className="truncate text-sm">
                        {row.inviteEmail}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge tone="warm">{sc.pending}</Badge>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => cancel.mutate(row.id)}
                          disabled={cancel.isPending}
                        >
                          {sc.cancel}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {accepted.length > 0 ? (
              <div>
                <h3 className="mb-2 text-sm font-medium text-text-muted">
                  {sc.connected}
                </h3>
                <ul className="space-y-2">
                  {accepted.map((row) => (
                    <li
                      key={row.id}
                      className="rounded-md border border-border px-3 py-2 text-sm"
                    >
                      {row.displayName}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section className="mb-6 pt-panel p-5">
        <h2 className="mb-4 text-[15px] font-medium">{sc.commitments}</h2>
        {loadingCommitments ? (
          <p className="text-sm text-text-muted">{c.loading}</p>
        ) : commitments.length === 0 ? (
          <EmptyState
            icon={<HandCoins className="h-8 w-8" />}
            title={sc.noCommitments}
            description={sc.noCommitmentsHint}
            action={
              connectedPeers.length > 0 ? (
                <Button size="sm" onClick={() => setCommitmentOpen(true)}>
                  {sc.newCommitment}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="space-y-4">
            {commitments.map((commitment) => {
              const allDone = commitment.members.every((m) => m.contributedAt);
              const myMember = commitment.members.find(
                (m) => m.userId === userId,
              );
              const canContribute = myMember && myMember.contributedAt == null;
              const isCreator = commitment.createdByUserId === userId;
              const canDelete =
                isCreator && commitment.members.every((m) => !m.contributedAt);

              return (
                <li
                  key={commitment.id}
                  className="rounded-md border border-border p-4"
                >
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{commitment.title}</p>
                      {commitment.dueDate ? (
                        <p className="text-xs text-text-muted">
                          {sc.dueDate}:{" "}
                          {format(parseISO(commitment.dueDate), "d MMM yyyy", {
                            locale: displayLocale,
                          })}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Money
                        amount={commitment.totalAmount}
                        currency={commitment.currency}
                      />
                      <Badge tone={allDone ? "green" : "warm"}>
                        {allDone ? sc.statusDone : sc.statusOpen}
                      </Badge>
                      {canDelete ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => remove.mutate(commitment.id)}
                          disabled={remove.isPending}
                        >
                          {sc.deleteCommitment}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  <ul className="space-y-2">
                    {commitment.members.map((member) => (
                      <li
                        key={member.id}
                        className="flex items-center justify-between gap-3 text-sm"
                      >
                        <span>{member.displayName ?? member.userId}</span>
                        <div className="flex items-center gap-2">
                          <Money
                            amount={member.shareAmount}
                            currency={commitment.currency}
                          />
                          {member.contributedAt ? (
                            <Badge tone="green">{sc.contributed}</Badge>
                          ) : (
                            <Badge tone="warm">{sc.pending}</Badge>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                  {canContribute ? (
                    <Button
                      className="mt-3"
                      size="sm"
                      variant="outline"
                      onClick={() => setContributeTarget(commitment)}
                    >
                      {sc.contribute}
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="pt-panel p-5">
          <h2 className="mb-4 text-[15px] font-medium">{s.balances}</h2>
          {balances.length === 0 ? (
            <p className="text-sm text-text-muted">{s.noPending}</p>
          ) : (
            <ul className="space-y-3">
              {balances.map((row) => (
                <li
                  key={row.contactId}
                  className="flex items-center justify-between gap-3 border-b border-border pb-3 last:border-0 last:pb-0"
                >
                  <div>
                    <p className="font-medium">{row.contactName}</p>
                    <p className="text-xs text-text-muted">
                      {fmt(s.pendingCount, { count: row.pendingCount })}
                    </p>
                  </div>
                  <Money amount={row.pendingAmount} currency={row.currency} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="pt-panel p-5">
          <h2 className="mb-4 text-[15px] font-medium">{s.contacts}</h2>
          {contacts.length === 0 ? (
            <EmptyState
              icon={<Users className="h-8 w-8" />}
              title={s.noContacts}
              description={s.noContactsHint}
              action={
                <Button size="sm" onClick={() => setContactOpen(true)}>
                  {s.newContact}
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2">
              {contacts.map((contact) => (
                <li
                  key={contact.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{contact.name}</p>
                    {contact.email ? (
                      <p className="truncate text-xs text-text-muted">
                        {contact.email}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={c.edit}
                      onClick={() => {
                        setEditContact(contact);
                        setContactOpen(true);
                      }}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={c.delete}
                      onClick={() => setDeleteTarget(contact)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-6 pt-panel p-5">
        <h2 className="mb-4 text-[15px] font-medium">{s.recent}</h2>
        {loading ? (
          <p className="text-sm text-text-muted">{c.loading}</p>
        ) : splits.length === 0 ? (
          <EmptyState
            icon={<Users className="h-8 w-8" />}
            title={s.noSplits}
            description={s.noSplitsHint}
          />
        ) : (
          <ul className="space-y-4">
            {splits.map((split) => (
              <li
                key={split.id}
                className="rounded-md border border-border p-4"
              >
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{split.title}</p>
                    <p className="text-xs text-text-muted">
                      {format(parseISO(split.date), "d MMM yyyy", {
                        locale: displayLocale,
                      })}
                    </p>
                  </div>
                  <div className="text-right">
                    <Money
                      amount={split.totalAmount}
                      currency={split.currency}
                    />
                    <p className="text-xs text-text-muted">
                      {s.myShare}:{" "}
                      <Money amount={split.myShare} currency={split.currency} />
                    </p>
                  </div>
                </div>
                <ul className="space-y-2">
                  {split.shares.map((share) => (
                    <li
                      key={share.id}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <span>{share.contactName}</span>
                      <div className="flex items-center gap-2">
                        <Money
                          amount={share.amount}
                          currency={share.currency}
                        />
                        {share.settledAt ? (
                          <Badge tone="green">{s.settled}</Badge>
                        ) : (
                          <>
                            <Badge tone="warm">{s.pending}</Badge>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={settleShare.isPending}
                              onClick={() =>
                                settleShare.mutate({
                                  splitId: split.id,
                                  shareId: share.id,
                                })
                              }
                            >
                              {s.markSettled}
                            </Button>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConnectionInviteDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onSubmit={async (body) => {
          await invite.mutateAsync(body);
        }}
      />

      <SharedCommitmentFormDialog
        open={commitmentOpen}
        onOpenChange={setCommitmentOpen}
        peers={connectedPeers}
        onSubmit={async (body) => {
          await createCommitment.mutateAsync(body);
        }}
      />

      <ContributeCommitmentDialog
        open={!!contributeTarget}
        onOpenChange={(open) => !open && setContributeTarget(null)}
        commitmentTitle={contributeTarget?.title ?? ""}
        onSubmit={async (body) => {
          if (!contributeTarget) return;
          await contribute.mutateAsync({ id: contributeTarget.id, body });
          setContributeTarget(null);
        }}
      />

      <ContactFormDialog
        open={contactOpen}
        onOpenChange={(open) => {
          setContactOpen(open);
          if (!open) setEditContact(null);
        }}
        contact={editContact}
        onSubmit={handleContactSubmit}
      />

      <SplitFormDialog
        open={splitOpen}
        onOpenChange={setSplitOpen}
        contacts={contacts}
        onSubmit={async (body) => {
          await createSplit.mutateAsync(body);
        }}
      />

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {fmt(s.deleteContactTitle, { name: deleteTarget?.name ?? "" })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {s.deleteContactBody}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{c.cancel}</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleDeleteContact()}>
              {c.delete}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
