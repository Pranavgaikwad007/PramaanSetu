import { Component, type ReactNode } from "react";
import { ErrorState } from "@/components/ui/States";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = {
    hasError: false,
    message: "",
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  override componentDidCatch(): void {
    // Error boundary captures unexpected render failures cleanly.
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-lg p-8">
          <ErrorState
            title="Unexpected Interface Error"
            description={
              this.state.message ||
              "An unexpected rendering error occurred. Reload to recover."
            }
            onRetry={() => window.location.reload()}
          />
        </div>
      );
    }
    return this.props.children;
  }
}
