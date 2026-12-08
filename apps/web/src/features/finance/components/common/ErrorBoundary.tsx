import { Component, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@finance/components/ui/button";
import { getFinanceMessages } from "../../../../lib/i18n";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override render() {
    if (this.state.hasError) {
      const f = getFinanceMessages();
      return (
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-8 text-center">
          <AlertTriangle className="h-10 w-10 text-warning" />
          <h2 className="font-serif text-xl">{f.error.title}</h2>
          <p className="max-w-md text-[13px] text-text-muted">
            {f.error.description}
          </p>
          <Button onClick={() => window.location.reload()}>
            {f.error.reload}
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
