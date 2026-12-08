import { cn } from "../../lib/cn";

type WizardStepperProps = {
  steps: { id: number; label: string }[];
  current: number;
};

export function WizardStepper({ steps, current }: WizardStepperProps) {
  return (
    <div
      className="flex items-center gap-3.5 pb-[18px]"
      role="navigation"
      aria-label="Pasos"
    >
      {steps.map((step, index) => {
        const isCurrent = step.id === current;
        const isDone = step.id < current;
        return (
          <span key={step.id} className="contents">
            {index > 0 ? (
              <span className="h-px flex-1 bg-[var(--line)]" aria-hidden />
            ) : null}
            <span
              className={cn("stepdot", isCurrent && "on", isDone && "done")}
            >
              <span className="n">{step.id}</span>
              {step.label}
            </span>
          </span>
        );
      })}
    </div>
  );
}
