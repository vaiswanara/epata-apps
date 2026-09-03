import React from 'react';
import { ErrorPage } from './ErrorPage';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Captured by e-PATA ErrorBoundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      const isChunkError = 
        this.state.error?.message?.includes('Failed to fetch dynamically imported module') ||
        this.state.error?.message?.includes('Loading chunk') ||
        this.state.error?.message?.includes('Importing a module script failed');

      return (
        <ErrorPage
          title={isChunkError ? "App Update Available" : "Application Update Required"}
          message={
            isChunkError 
              ? "A new version of e-PATA has been published with updated study materials. Please click below to refresh and load the latest version."
              : "An update or network change was detected. Please refresh the application to continue with the latest study resources."
          }
          errorDetails={this.state.error?.message}
        />
      );
    }

    return this.props.children;
  }
}
