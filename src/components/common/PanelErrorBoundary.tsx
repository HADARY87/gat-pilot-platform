import React from 'react';

interface PanelErrorBoundaryProps {
  label?: string;
  children: React.ReactNode;
}

interface PanelErrorBoundaryState {
  hasError: boolean;
}

export class PanelErrorBoundary extends React.Component<
  PanelErrorBoundaryProps,
  PanelErrorBoundaryState
> {
  constructor(props: PanelErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): PanelErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Intentionally silent to prevent cascading crashes in quiz/CBT sessions
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="rounded-lg border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200"
        >
          تعذر عرض {this.props.label || 'المكوّن'} مؤقتاً بسبب تعارض في البيانات.
        </div>
      );
    }
    return this.props.children;
  }
}