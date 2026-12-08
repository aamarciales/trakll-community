import { useState } from 'react'
import { format } from 'date-fns'
import { Plus, X, ZoomIn } from 'lucide-react'
import {
  Dialog,
  DialogContent,
} from '@finance/components/ui/dialog'
import { Button } from '@finance/components/ui/button'
import { Input } from '@finance/components/ui/input'
import { Label } from '@finance/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@finance/components/ui/select'
import { Badge } from '@finance/components/common/Badge'
import { Lightbox } from '@finance/components/common/Lightbox'
import { CURRENCIES, VISIBLE_TYPES } from '@finance/lib/validators'
import { formatMoney } from '@finance/lib/format'
import { ocrResidualCharge, type OcrResult, type OcrItem } from '@finance/lib/ocr'
import type { Category, CapitalAccount } from '@finance/types/domain'
import { useT, fmt } from '../../../../lib/i18n'

export interface OcrInvoiceData {
  merchant: string
  date: string
  currency: 'COP' | 'USD' | 'EUR'
  categoryId: number
  transactionType: 'expense' | 'income'
  items: Array<{ name: string; quantity: number; unitPrice: number }>
  subtotal?: number
  discount?: number
  total: number
  attachmentUrl?: string
  accountId?: string | null
  actualAmount?: number | null
}

export interface OcrTransactionData {
  concept: string
  date: string
  amount: number
  currency: 'COP' | 'USD' | 'EUR'
  categoryId: number
  transactionType: 'expense' | 'income'
  attachments?: string[]
  accountId?: string | null
  actualAmount?: number | null
}

interface OcrPreviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  result: OcrResult
  imageBlob: Blob
  categories: Category[]
  capitalAccounts?: CapitalAccount[]
  officialTrm?: number
  onSaveInvoice?: (data: OcrInvoiceData) => Promise<void>
  onSaveTransaction?: (data: OcrTransactionData) => Promise<void>
}

export function OcrPreviewDialog({ open, onOpenChange, result, imageBlob, categories, capitalAccounts = [], officialTrm = 0, onSaveInvoice, onSaveTransaction }: OcrPreviewDialogProps) {
  const f = useT().finance
  const c = f.common
  const o = f.ocr
  const typeLabels: Record<(typeof VISIBLE_TYPES)[number], string> = {
    expense: c.expense,
    income: c.income,
  }
  const [merchant, setMerchant] = useState(result.merchant)
  const parsedDate = typeof result.date === 'string' ? result.date : format(result.date, 'yyyy-MM-dd')
  const [date, setDate] = useState(parsedDate)
  const [currency, setCurrency] = useState<'COP' | 'USD' | 'EUR'>(result.currency === 'USD' ? 'USD' : result.currency === 'EUR' ? 'EUR' : 'COP')
  const [transactionType, setTransactionType] = useState<'expense' | 'income'>('expense')
  const filteredCategories = categories.filter(c => c.type === transactionType)
  const [categoryId, setCategoryId] = useState<string>(() => {
    const firstExpense = categories.find(c => c.type === 'expense')
    return String(firstExpense?.id ?? '')
  })

  function handleTransactionTypeChange(type: 'expense' | 'income') {
    setTransactionType(type)
    const first = categories.find(c => c.type === type)
    setCategoryId(String(first?.id ?? ''))
  }
  const [accountId, setAccountId] = useState<string | null>(null)
  const [actualAmount, setActualAmount] = useState<number | null>(null)
  const [items, setItems] = useState<OcrItem[]>(() => {
    const mapped = result.items
      .filter((i) => (i.lineTotal ?? i.quantity * i.price) !== 0)
      .map((i) => {
        if (i.lineTotal && i.quantity > 0) {
          return { ...i, price: Math.round(i.lineTotal / i.quantity) }
        }
        return { ...i }
      })
    const itemsTotal = mapped.reduce((s, i) => s + i.quantity * i.price, 0)
    const residual = ocrResidualCharge(
      itemsTotal,
      result.discount ?? 0,
      result.total,
    )
    if (residual == null) return mapped
    return [
      ...mapped,
      {
        description: o.receiptCharges,
        quantity: 1,
        price: residual,
        lineTotal: residual,
      },
    ]
  })
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const itemsTotal = items.reduce((s, i) => s + i.quantity * i.price, 0)
  const discount = result.discount ?? 0
  const total = Math.max(0, itemsTotal - discount)
  const receiptTotal = result.total
  const totalDelta = Math.abs(total - (receiptTotal ?? 0))
  const showTotalMismatch = (receiptTotal ?? 0) > 0 && totalDelta >= 1
  const realConfidence = result.realConfidence ?? 'low'

  function updateItem(index: number, field: keyof OcrItem, value: string | number) {
    setItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item))
  }

  function removeItem(index: number) {
    setItems(prev => prev.filter((_, i) => i !== index))
  }

  function addItem() {
    setItems(prev => [...prev, { description: '', quantity: 1, price: 0 }])
  }

  async function handleSaveInvoice() {
    if (!onSaveInvoice) return
    setSaving(true)
    try {
      await onSaveInvoice({
        merchant,
        date,
        currency,
        categoryId: Number(categoryId),
        transactionType,
        items: items.map(i => ({
          name: i.description,
          quantity: i.quantity,
          unitPrice: i.price,
        })),
        subtotal: itemsTotal,
        discount: discount || undefined,
        total,
        attachmentUrl: result.imageUrl,
        accountId,
        actualAmount,
      })
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveTransaction() {
    if (!onSaveTransaction) return
    setSaving(true)
    try {
      await onSaveTransaction({
        concept: merchant,
        date,
        amount: total,
        currency,
        categoryId: Number(categoryId),
        transactionType,
        attachments: result.imageUrl ? [result.imageUrl] : undefined,
        accountId,
        actualAmount,
      })
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  const confidenceBadge: { tone: 'green' | 'gold' | 'danger'; label: string } =
    realConfidence === 'high'
      ? { tone: 'green', label: o.validated }
      : realConfidence === 'medium'
        ? { tone: 'gold', label: o.reviewAmounts }
        : { tone: 'danger', label: o.reviewRequired }

  const imageUrl = URL.createObjectURL(imageBlob)

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-[95vw] sm:max-w-4xl p-0 overflow-hidden" showCloseButton={false}>
          <div className="max-h-[90vh] overflow-y-auto bg-surface">
            {/* Header */}
            <div className="sticky top-0 z-10 border-b border-border bg-surface px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <h2 className="font-serif text-xl">{o.title}</h2>
                  <Badge tone={confidenceBadge.tone}>{confidenceBadge.label}</Badge>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[240px_1fr]">
              {/* Image */}
              <div>
                <Label className="mb-2 block text-[11px] uppercase tracking-[0.06em] text-text-muted">{c.image}</Label>
                <button
                  type="button"
                  onClick={() => setLightboxSrc(imageUrl)}
                  className="group relative block overflow-hidden rounded-md border border-border"
                >
                  <img src={imageUrl} alt={c.receipt} className="w-full object-contain" />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/20">
                    <ZoomIn className="h-6 w-6 text-white opacity-0 transition-opacity group-hover:opacity-100" />
                  </div>
                </button>
              </div>

              {/* Form */}
              <div className="space-y-4">
                <div className="grid grid-cols-[1fr_120px_100px] gap-3">
                  <div className="grid gap-1.5">
                    <Label>{c.merchant}</Label>
                    <Input value={merchant} onChange={e => setMerchant(e.target.value)} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{c.date}</Label>
                    <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{c.currency}</Label>
                    <Select value={currency} onValueChange={v => setCurrency(v as 'COP' | 'USD' | 'EUR')}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-[140px_1fr] gap-3">
                  <div className="grid gap-1.5">
                    <Label>{c.type}</Label>
                    <Select value={transactionType} onValueChange={v => handleTransactionTypeChange(v as 'expense' | 'income')}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {VISIBLE_TYPES.map(t => (
                          <SelectItem key={t} value={t}>{typeLabels[t]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1.5">
                    <Label>{c.category}</Label>
                    <Select value={categoryId} onValueChange={setCategoryId}>
                      <SelectTrigger><SelectValue placeholder={c.select} /></SelectTrigger>
                      <SelectContent>
                        {filteredCategories.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {capitalAccounts.length > 0 && (
                  <div className="grid gap-1.5">
                    <Label>{c.account}</Label>
                    <Select
                      value={accountId ?? '__none__'}
                      onValueChange={v => setAccountId(v === '__none__' ? null : v)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={c.none} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">{c.none}</SelectItem>
                        {capitalAccounts.map(acc => (
                          <SelectItem key={acc.id} value={acc.id}>
                            {acc.name} ({acc.currency})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {(() => {
                  const selAcc = capitalAccounts.find(a => a.id === accountId)
                  return selAcc && currency !== selAcc.currency
                })() && (
                  <div className="grid gap-1.5">
                    <Label>{fmt(o.actualAmountDebited, { currency: capitalAccounts.find(a => a.id === accountId)!.currency })}</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder={`Optional · official FX rate: ${officialTrm.toLocaleString('en-US')}`}
                      value={actualAmount ?? ''}
                      onChange={(e) => setActualAmount(e.target.value === '' ? null : Number(e.target.value))}
                    />
                    <p className="text-[11px] text-text-muted">
                      {o.fxHint}
                    </p>
                  </div>
                )}

                {/* Validation warning */}
                {showTotalMismatch && (
                  <div className="rounded-md border border-danger-strong/30 bg-danger-strong/5 px-4 py-3 text-[13px] text-danger-strong">
                    <p className="font-medium">{fmt(o.validationWarning, {
                      computed: formatMoney(total, currency),
                      total: formatMoney(receiptTotal, currency),
                      delta: formatMoney(totalDelta, currency),
                    })}</p>
                  </div>
                )}

                {/* Items table */}
                <div>
                  <Label className="mb-2 block text-[11px] uppercase tracking-[0.06em] text-text-muted">{fmt(o.itemsCount, { count: items.length })}</Label>
                  <div className="rounded-md border border-border">
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-border text-[11px] uppercase tracking-[0.06em] text-text-faint">
                          <th className="py-1.5 pl-3 pr-2 font-medium">{c.description}</th>
                          <th className="w-16 py-1.5 px-1 text-center font-medium">{c.qty}</th>
                          <th className="w-24 py-1.5 px-1 text-right font-medium">{c.price}</th>
                          <th className="w-24 py-1.5 px-1 text-right font-medium">{c.subtotal}</th>
                          <th className="w-8 py-1.5 pr-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((item, i) => (
                          <tr key={i} className="border-b border-border/30">
                            <td className="py-1 pl-3 pr-2">
                              <Input
                                value={item.description}
                                onChange={e => updateItem(i, 'description', e.target.value)}
                                className="h-7 text-[13px]"
                              />
                            </td>
                            <td className="py-1 px-1">
                              <Input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={e => updateItem(i, 'quantity', Number(e.target.value) || 1)}
                                className="h-7 text-[13px] font-mono text-center"
                              />
                            </td>
                            <td className="py-1 px-1">
                              <Input
                                type="number"
                                step="any"
                                value={item.price}
                                onChange={e => updateItem(i, 'price', Number(e.target.value) || 0)}
                                className="h-7 text-[13px] font-mono text-right"
                              />
                            </td>
                            <td className="py-1 px-1 text-right font-mono text-[13px]">
                              {formatMoney(item.quantity * item.price, currency)}
                            </td>
                            <td className="py-1 pr-2">
                              <button
                                type="button"
                                onClick={() => removeItem(i)}
                                className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-surface-2"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <button
                      type="button"
                      onClick={addItem}
                      className="flex w-full items-center justify-center gap-1 py-1.5 text-[12px] text-text-muted hover:text-text"
                    >
                      <Plus className="h-3 w-3" /> {o.addItem}
                    </button>
                  </div>
                </div>

                {/* Totals */}
                <div className="rounded-md bg-surface-2 px-4 py-3 space-y-1.5">
                  {discount > 0 && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] uppercase tracking-[0.06em] text-text-muted">{c.subtotal}</span>
                        <span className="font-mono text-[13px]">{formatMoney(itemsTotal, currency)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] uppercase tracking-[0.06em] text-text-muted">{c.discount}</span>
                        <span className="font-mono text-[13px] text-brand">−{formatMoney(discount, currency)}</span>
                      </div>
                    </>
                  )}
                  <div className={discount > 0 ? 'flex items-center justify-between pt-1 border-t border-border/50' : 'flex items-center justify-between'}>
                    <span className="text-[12px] uppercase tracking-[0.06em] text-text-muted">{c.total}</span>
                    <span className="font-mono text-[15px] font-medium">{formatMoney(total, currency)}</span>
                  </div>
                  {showTotalMismatch && (
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] uppercase tracking-[0.06em] text-text-muted">{o.receiptTotal}</span>
                      <span className="font-mono text-[13px]">{formatMoney(receiptTotal, currency)}</span>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
                  <Button variant="outline" onClick={() => onOpenChange(false)}>{c.cancel}</Button>
                  {onSaveTransaction && (
                    <Button
                      variant="outline"
                      onClick={handleSaveTransaction}
                      disabled={saving || !categoryId}
                    >
                      {saving ? c.saving : o.saveAsTransaction}
                    </Button>
                  )}
                  {onSaveInvoice && (
                    <Button
                      onClick={handleSaveInvoice}
                      disabled={saving || !categoryId || items.length === 0}
                    >
                      {saving ? c.saving : o.saveAsInvoice}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Lightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
    </>
  )
}
