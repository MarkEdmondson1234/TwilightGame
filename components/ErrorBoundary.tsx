import React from 'react';
import ReportProblemButton from './ReportProblem';
import { reportError } from '../utils/errorReporting';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Global error boundary that catches uncaught React errors.
 * Without this, any error in the game loop or render kills the entire
 * React tree — on iPad Safari, a blank page triggers automatic reloads.
 * This shows a friendly recovery screen instead.
 */
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[ErrorBoundary] Game crashed:', error, errorInfo.componentStack);
    reportError(error, 'game_crash', { componentStack: errorInfo.componentStack ?? undefined });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleClearAndReload = () => {
    try {
      localStorage.removeItem('twilight_game_state');
    } catch {
      // Ignore storage errors during cleanup
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100vh',
            backgroundColor: '#1a1a2e',
            color: '#e0e0e0',
            fontFamily: 'system-ui, sans-serif',
            padding: '2rem',
            textAlign: 'center',
          }}
        >
          <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem', color: '#f0c040' }}>
            Something went wrong
          </h1>
          <p style={{ marginBottom: '0.5rem', opacity: 0.7, maxWidth: '400px' }}>
            The game encountered an error. Your progress has been saved.
          </p>
          <p style={{ marginBottom: '2rem', opacity: 0.5, fontSize: '0.8rem', maxWidth: '400px' }}>
            {this.state.error?.message || 'Unknown error'}
          </p>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              onClick={this.handleReload}
              style={{
                padding: '0.75rem 1.5rem',
                fontSize: '1rem',
                backgroundColor: '#4a6741',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                cursor: 'pointer',
              }}
            >
              Reload Game
            </button>
            <button
              onClick={this.handleClearAndReload}
              style={{
                padding: '0.75rem 1.5rem',
                fontSize: '1rem',
                backgroundColor: '#6b3a3a',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                cursor: 'pointer',
              }}
            >
              Reset Save & Reload
            </button>
            <ReportProblemButton
              afterCrash
              style={{
                padding: '0.75rem 1.5rem',
                fontSize: '1rem',
                backgroundColor: 'transparent',
                color: 'white',
                border: '2px solid #e0e0e0',
                borderRadius: '0.5rem',
                cursor: 'pointer',
              }}
            />
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
