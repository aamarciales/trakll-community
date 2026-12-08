import { useState, useMemo, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Globe, ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@finance/components/ui/dialog";
import { Button } from "@finance/components/ui/button";
import { Input } from "@finance/components/ui/input";
import { Label } from "@finance/components/ui/label";
import { Checkbox } from "@finance/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@finance/components/ui/select";
import { useQueryClient } from "@tanstack/react-query";
import { useApi } from "@finance/lib/api";
import { getEquivalentAmounts } from "@finance/lib/currency";
import { calculateTitheForIncome, isTitheEnabled } from "@finance/lib/tithe";
import { useSettings } from "@finance/hooks/useSettings";
import type { FinanceFxContext } from "@finance/hooks/useTransactions";
import { CURRENCIES } from "@finance/lib/validators";
import type { Category, Currency } from "@finance/types/domain";
import { useT, fmt } from "../../../../lib/i18n";

const PLATFORMS = [
  "Wise",
  "PayPal",
  "Transferencia bancaria",
  "Binance",
  "Plenti",
  "Otro",
] as const;

type Step1Values = {
  date: string;
  concept: string;
  amount: number;
  currency: (typeof CURRENCIES)[number];
  incomeCategoryId: number;
  platform: string;
};

interface WizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  rates: FinanceFxContext;
}

interface FeeConfig {
  enabled: boolean;
  receiveFee: number;
  sendFee: number;
  platformName?: string;
}

interface ConversionConfig {
  enabled: boolean;
  toCurrency: Currency;
  receivedAmount: number;
}

export function IntlPaymentWizard({
  open,
  onOpenChange,
  categories,
  rates,
}: WizardProps) {
  const f = useT().finance;
  const c = f.common;
  const ip = f.intlPayment;
  const step1Schema = z.object({
    date: z.string().min(1),
    concept: z.string().min(1, ip.descriptionRequired),
    amount: z.number({ message: ip.amountRequired }).positive(),
    currency: z.enum(CURRENCIES),
    incomeCategoryId: z.number().positive(),
    platform: z.string().min(1),
  });
  const { settings } = useSettings();
  const secondaryCurrency =
    settings?.secondaryCurrency ?? rates.secondaryCurrency;
  const [step, setStep] = useState(1);
  const [originFees, setOriginFees] = useState<FeeConfig>({
    enabled: false,
    receiveFee: 0,
    sendFee: 0,
  });
  const [intermediateFees, setIntermediateFees] = useState<FeeConfig>({
    enabled: false,
    receiveFee: 0,
    sendFee: 0,
    platformName: "",
  });
  const [conversion, setConversion] = useState<ConversionConfig>({
    enabled: false,
    toCurrency: secondaryCurrency,
    receivedAmount: 0,
  });
  const [customPlatform, setCustomPlatform] = useState(false);

  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === "income"),
    [categories],
  );

  const {
    register,
    control,
    handleSubmit: handleSubmitStep1,
    watch,
    formState: { errors },
  } = useForm<Step1Values>({
    resolver: zodResolver(step1Schema),
    defaultValues: {
      date: new Date().toISOString().slice(0, 10),
      concept: "",
      amount: 0,
      currency: "USD",
      incomeCategoryId: 0,
      platform: "Wise",
    },
  });

  const step1 = watch();

  const totalFees = useMemo(() => {
    const origin = originFees.enabled
      ? originFees.receiveFee + originFees.sendFee
      : 0;
    const inter = intermediateFees.enabled
      ? intermediateFees.receiveFee + intermediateFees.sendFee
      : 0;
    return origin + inter;
  }, [originFees, intermediateFees]);

  const amountAfterFees = useMemo(
    () => Math.max(0, step1.amount - totalFees),
    [step1.amount, totalFees],
  );

  const effectiveRate = useMemo(() => {
    if (!conversion.enabled || amountAfterFees === 0) return 0;
    return conversion.receivedAmount / amountAfterFees;
  }, [conversion, amountAfterFees]);

  const trmDelta = useMemo(() => {
    if (!conversion.enabled || effectiveRate === 0) return null;
    if (
      step1.currency === "USD" &&
      conversion.toCurrency === secondaryCurrency
    ) {
      const diff = effectiveRate - rates.trm;
      return {
        diff,
        label: fmt(ip.trmDelta, {
          rate: effectiveRate.toFixed(0),
          trm: rates.trm.toFixed(0),
        }),
      };
    }
    return null;
  }, [conversion, effectiveRate, rates.trm, step1.currency, secondaryCurrency]);

  const titheInfo = useMemo(() => {
    if (!settings || step < 5 || !isTitheEnabled(settings)) return null;
    if (
      !step1.incomeCategoryId ||
      step1.incomeCategoryId <= 0 ||
      !step1.amount ||
      step1.amount <= 0
    )
      return null;
    return calculateTitheForIncome(
      step1.amount,
      step1.incomeCategoryId,
      settings,
    );
  }, [settings, step, step1.amount, step1.incomeCategoryId]);

  const pendingTxs = useMemo(() => {
    const txs: Array<{
      label: string;
      type: string;
      amount: number;
      currency: string;
      categoryName: string;
    }> = [];

    txs.push({
      label: `+${step1.currency} ${step1.amount.toFixed(2)}  ${step1.concept}`,
      type: "income",
      amount: step1.amount,
      currency: step1.currency,
      categoryName:
        incomeCategories.find((c) => c.id === step1.incomeCategoryId)?.name ??
        "",
    });

    if (originFees.enabled) {
      if (originFees.receiveFee > 0)
        txs.push({
          label: `−${step1.currency} ${originFees.receiveFee.toFixed(2)}  ${ip.txReceiveFee} (${step1.platform})`,
          type: "expense",
          amount: originFees.receiveFee,
          currency: step1.currency,
          categoryName: ip.categoryBankFees,
        });
      if (originFees.sendFee > 0)
        txs.push({
          label: `−${step1.currency} ${originFees.sendFee.toFixed(2)}  ${ip.txSendFee} (${step1.platform})`,
          type: "expense",
          amount: originFees.sendFee,
          currency: step1.currency,
          categoryName: ip.categoryBankFees,
        });
    }

    if (intermediateFees.enabled) {
      const name = intermediateFees.platformName || ip.intermediary;
      if (intermediateFees.receiveFee > 0)
        txs.push({
          label: `−${step1.currency} ${intermediateFees.receiveFee.toFixed(2)}  ${ip.txReceiveFee} (${name})`,
          type: "expense",
          amount: intermediateFees.receiveFee,
          currency: step1.currency,
          categoryName: ip.categoryBankFees,
        });
      if (intermediateFees.sendFee > 0)
        txs.push({
          label: `−${step1.currency} ${intermediateFees.sendFee.toFixed(2)}  ${ip.txSendFee} (${name})`,
          type: "expense",
          amount: intermediateFees.sendFee,
          currency: step1.currency,
          categoryName: ip.categoryBankFees,
        });
    }

    if (conversion.enabled && conversion.receivedAmount > 0) {
      txs.push({
        label: `−${step1.currency} ${amountAfterFees.toFixed(2)}  ${fmt(ip.txTransfer, { from: step1.currency, to: conversion.toCurrency })}`,
        type: "transfer",
        amount: amountAfterFees,
        currency: step1.currency,
        categoryName: "Transferencias",
      });
      txs.push({
        label: `+${conversion.toCurrency} ${conversion.receivedAmount.toFixed(0)}  ${fmt(ip.txReceivedIn, { currency: conversion.toCurrency })}`,
        type: "transfer",
        amount: conversion.receivedAmount,
        currency: conversion.toCurrency,
        categoryName: "Transferencias",
      });
    }

    if (titheInfo && titheInfo.tithe > 0) {
      txs.push({
        label: `−${step1.currency} ${titheInfo.tithe.toFixed(2)}  ${ip.txTithe}`,
        type: "expense",
        amount: titheInfo.tithe,
        currency: step1.currency,
        categoryName: ip.categoryTithe,
      });
    }
    if (titheInfo && titheInfo.offering > 0) {
      txs.push({
        label: `−${step1.currency} ${titheInfo.offering.toFixed(2)}  ${ip.txOffering}`,
        type: "expense",
        amount: titheInfo.offering,
        currency: step1.currency,
        categoryName: "Ofrendas",
      });
    }

    return txs;
  }, [
    step1,
    originFees,
    intermediateFees,
    conversion,
    amountAfterFees,
    titheInfo,
    incomeCategories,
    ip,
  ]);

  const [checkedTxs, setCheckedTxs] = useState<Record<number, boolean>>({});

  // Reset wizard state when dialog opens
  useEffect(() => {
    if (open) {
      setStep(1);
      setOriginFees({ enabled: false, receiveFee: 0, sendFee: 0 });
      setIntermediateFees({
        enabled: false,
        receiveFee: 0,
        sendFee: 0,
        platformName: "",
      });
      setConversion({
        enabled: false,
        toCurrency: secondaryCurrency,
        receivedAmount: 0,
      });
      setCheckedTxs({});
      setCustomPlatform(false);
    }
  }, [open]);

  const isTxChecked = (i: number) => checkedTxs[i] !== false;

  const api = useApi();
  const queryClient = useQueryClient();

  async function handleConfirm() {
    const groupId = crypto.randomUUID();

    try {
      for (let i = 0; i < pendingTxs.length; i++) {
        const tx = pendingTxs[i];
        if (!tx || !isTxChecked(i)) continue;
        const cat = categories.find((c) => c.name === tx.categoryName);
        if (!cat?.id) continue;

        const isConversionTx = conversion.enabled && tx.type === "transfer";
        const txTrm =
          isConversionTx &&
          step1.currency === "USD" &&
          conversion.toCurrency === secondaryCurrency &&
          effectiveRate > 0
            ? effectiveRate
            : rates.trm;
        const txRates = { trm: txTrm, eurToUsd: rates.eurToUsd };

        const { amountInBase, amountInSecondary } = getEquivalentAmounts(
          tx.amount,
          tx.currency as Currency,
          rates.secondaryCurrency,
          txRates,
        );
        await api.post("/transactions", {
          date: step1.date,
          type: tx.type,
          flowDirection:
            tx.type === "income" ||
            (tx.type === "transfer" && tx.currency === conversion.toCurrency)
              ? "inflow"
              : "outflow",
          concept: tx.label.replace(/[+-]\w+\s[\d.]+\s{2}/, "").trim(),
          categoryId: cat.id,
          amount: tx.amount,
          currency: tx.currency,
          trm: txTrm,
          amountInBase,
          amountInSecondary,
          transferGroupId: groupId,
        });
      }
      toast.success(
        fmt(ip.successSaved, {
          count: pendingTxs.filter((_, i) => isTxChecked(i)).length,
        }),
      );
      await queryClient.invalidateQueries();
      onOpenChange(false);
      setStep(1);
    } catch {
      toast.error(f.toasts.intlPaymentError);
    }
  }

  const STEP_TITLES = [ip.step1, ip.step2, ip.step3, ip.step4, ip.step5Summary];

  function goBack() {
    if (step > 1) setStep(step - 1);
  }

  const footer = (() => {
    if (step === 1)
      return (
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {c.cancel}
          </Button>
          <Button type="submit" form="wizard-step-1">
            {c.next}
          </Button>
        </DialogFooter>
      );
    if (step === 2)
      return (
        <DialogFooter>
          <Button onClick={() => setStep(3)}>{c.next}</Button>
        </DialogFooter>
      );
    if (step === 3)
      return (
        <DialogFooter>
          <Button onClick={() => setStep(4)}>{c.next}</Button>
        </DialogFooter>
      );
    if (step === 4)
      return (
        <DialogFooter>
          <Button onClick={() => setStep(5)}>{c.next}</Button>
        </DialogFooter>
      );
    return (
      <DialogFooter>
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          {c.cancel}
        </Button>
        <Button onClick={handleConfirm}>{c.confirm}</Button>
      </DialogFooter>
    );
  })();

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) setCustomPlatform(false);
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl flex items-center gap-2">
            {step > 1 && (
              <button
                type="button"
                onClick={goBack}
                className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-surface-2 hover:text-text-default transition-colors -ml-1"
                aria-label={c.back}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
            <Globe className="h-5 w-5" />
            {ip.title}
          </DialogTitle>
          <p className="text-[12px] text-text-muted">
            {fmt(ip.stepOf, {
              step,
              total: 5,
              title: STEP_TITLES[step - 1] ?? "",
            })}
          </p>
        </DialogHeader>

        <div className="overflow-y-auto -mx-4 px-4 flex-1">
          {step === 1 && (
            <form
              id="wizard-step-1"
              onSubmit={handleSubmitStep1(() => setStep(2))}
              className="grid gap-4 py-2"
            >
              <div className="grid gap-1.5">
                <Label>{c.date}</Label>
                <Input type="date" {...register("date")} />
              </div>
              <div className="grid gap-1.5">
                <Label>{ip.clientDescription}</Label>
                <Input
                  {...register("concept")}
                  placeholder={ip.conceptPlaceholder}
                />
                {errors.concept && (
                  <p className="text-[12px] text-danger-strong">
                    {errors.concept.message}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-[1fr_90px] gap-2">
                <div className="grid gap-1.5">
                  <Label>{c.amount}</Label>
                  <Input
                    type="number"
                    step="any"
                    {...register("amount", { valueAsNumber: true })}
                    className="font-mono"
                  />
                  {errors.amount && (
                    <p className="text-[12px] text-danger-strong">
                      {errors.amount.message}
                    </p>
                  )}
                </div>
                <div className="grid gap-1.5">
                  <Label>{c.currency}</Label>
                  <Controller
                    name="currency"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CURRENCIES.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label>{ip.incomeCategory}</Label>
                <Controller
                  name="incomeCategoryId"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value ? String(field.value) : ""}
                      onValueChange={(v) => field.onChange(Number(v))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={c.select} />
                      </SelectTrigger>
                      <SelectContent>
                        {incomeCategories.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{ip.originPlatform}</Label>
                <Controller
                  name="platform"
                  control={control}
                  render={({ field }) =>
                    customPlatform ? (
                      <Input
                        value={field.value}
                        onChange={(e) => field.onChange(e.target.value)}
                        placeholder={ip.platformName}
                        autoFocus
                      />
                    ) : (
                      <Select
                        value={field.value}
                        onValueChange={(v) => {
                          if (v === "Otro") {
                            field.onChange("");
                            setCustomPlatform(true);
                          } else {
                            field.onChange(v);
                          }
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder={c.select} />
                        </SelectTrigger>
                        <SelectContent>
                          {PLATFORMS.map((p) => (
                            <SelectItem key={p} value={p}>
                              {p}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )
                  }
                />
              </div>
            </form>
          )}

          {step === 2 && (
            <div className="grid gap-4 py-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={originFees.enabled}
                  onCheckedChange={(v) =>
                    setOriginFees((f) => ({ ...f, enabled: !!v }))
                  }
                />
                <span className="text-[13px]">{ip.originFeesQuestion}</span>
              </label>
              {originFees.enabled && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label>
                      {fmt(ip.receiveFee, { currency: step1.currency })}
                    </Label>
                    <Input
                      type="number"
                      step="any"
                      value={originFees.receiveFee}
                      onChange={(e) =>
                        setOriginFees((f) => ({
                          ...f,
                          receiveFee: Number(e.target.value) || 0,
                        }))
                      }
                      className="font-mono"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>
                      {fmt(ip.sendFee, { currency: step1.currency })}
                    </Label>
                    <Input
                      type="number"
                      step="any"
                      value={originFees.sendFee}
                      onChange={(e) =>
                        setOriginFees((f) => ({
                          ...f,
                          sendFee: Number(e.target.value) || 0,
                        }))
                      }
                      className="font-mono"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-4 py-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={intermediateFees.enabled}
                  onCheckedChange={(v) =>
                    setIntermediateFees((f) => ({ ...f, enabled: !!v }))
                  }
                />
                <span className="text-[13px]">{ip.intermediateQuestion}</span>
              </label>
              {intermediateFees.enabled && (
                <>
                  <div className="grid gap-1.5">
                    <Label>{ip.platformName}</Label>
                    <Input
                      value={intermediateFees.platformName}
                      onChange={(e) =>
                        setIntermediateFees((f) => ({
                          ...f,
                          platformName: e.target.value,
                        }))
                      }
                      placeholder={ip.platformPlaceholder}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label>
                        {fmt(ip.receiveFee, { currency: step1.currency })}
                      </Label>
                      <Input
                        type="number"
                        step="any"
                        value={intermediateFees.receiveFee}
                        onChange={(e) =>
                          setIntermediateFees((f) => ({
                            ...f,
                            receiveFee: Number(e.target.value) || 0,
                          }))
                        }
                        className="font-mono"
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>
                        {fmt(ip.sendFee, { currency: step1.currency })}
                      </Label>
                      <Input
                        type="number"
                        step="any"
                        value={intermediateFees.sendFee}
                        onChange={(e) =>
                          setIntermediateFees((f) => ({
                            ...f,
                            sendFee: Number(e.target.value) || 0,
                          }))
                        }
                        className="font-mono"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="grid gap-4 py-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={conversion.enabled}
                  onCheckedChange={(v) =>
                    setConversion((c) => ({ ...c, enabled: !!v }))
                  }
                />
                <span className="text-[13px]">{ip.conversionQuestion}</span>
              </label>
              {conversion.enabled && (
                <>
                  <div className="grid grid-cols-[1fr_1fr] gap-3">
                    <div className="grid gap-1.5">
                      <Label>{ip.from}</Label>
                      <Input value={step1.currency} disabled />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>{ip.to}</Label>
                      <Select
                        value={conversion.toCurrency}
                        onValueChange={(v) =>
                          setConversion((c) => ({
                            ...c,
                            toCurrency: v as Currency,
                          }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CURRENCIES.filter((c) => c !== step1.currency).map(
                            (c) => (
                              <SelectItem key={c} value={c}>
                                {c}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="rounded-md bg-surface-2 px-3 py-2 text-[12px] text-text-muted">
                    {fmt(ip.convertedAmount, {
                      currency: step1.currency,
                      amount: amountAfterFees.toFixed(2),
                    })}
                  </div>
                  <div className="grid gap-1.5">
                    <Label>
                      {fmt(ip.amountReceivedIn, {
                        currency: conversion.toCurrency,
                      })}
                    </Label>
                    <Input
                      type="number"
                      step="any"
                      value={conversion.receivedAmount}
                      onChange={(e) =>
                        setConversion((c) => ({
                          ...c,
                          receivedAmount: Number(e.target.value) || 0,
                        }))
                      }
                      className="font-mono"
                    />
                  </div>
                  {effectiveRate > 0 && (
                    <p className="text-[12px] text-text-muted">
                      {fmt(ip.effectiveRate, {
                        rate: effectiveRate.toFixed(2),
                        from: step1.currency,
                        to: conversion.toCurrency,
                      })}
                    </p>
                  )}
                  {trmDelta && (
                    <p
                      className={`text-[12px] ${trmDelta.diff < 0 ? "text-danger-strong" : "text-rec"}`}
                    >
                      {trmDelta.label}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="grid gap-4 py-2">
              <div className="space-y-1.5">
                {pendingTxs.map((tx, i) => (
                  <label
                    key={i}
                    className="flex items-center gap-2 text-[13px]"
                  >
                    <Checkbox
                      checked={isTxChecked(i)}
                      onCheckedChange={(v) =>
                        setCheckedTxs((prev) => ({ ...prev, [i]: !!v }))
                      }
                    />
                    <span>{tx.label}</span>
                  </label>
                ))}
              </div>

              {titheInfo && (
                <div className="border-t border-border pt-3 text-[12px] text-text-muted">
                  <p>
                    {fmt(ip.titheSetAside, {
                      pct: titheInfo.tithe.toFixed(0),
                      currency: step1.currency,
                      amount: titheInfo.tithe.toFixed(2),
                    })}
                  </p>
                  <p>
                    {fmt(ip.offeringSetAside, {
                      pct: titheInfo.offering.toFixed(0),
                      currency: step1.currency,
                      amount: titheInfo.offering.toFixed(2),
                    })}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {footer}
      </DialogContent>
    </Dialog>
  );
}
