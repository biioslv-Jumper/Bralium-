import React from 'react';
import { log } from '../utils/log';

/** Isola erros de um painel: o resto do programa continua funcionando e o painel pode ser recarregado. */
export class ErrorBoundary extends React.Component<{ name: string; children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) { log('error', 'ui:' + this.props.name, error.message, { stack: error.stack, component: info.componentStack?.slice(0, 1500) }); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="panelerror" role="alert" data-testid="panel-error">
        <b>{this.props.name}: ocorreu um erro</b>
        <span className="muted small">{this.state.error.message}</span>
        <span className="muted small">O erro foi registrado em Configurações → Diagnóstico. Seu projeto não foi perdido.</span>
        <button className="btn small" onClick={() => this.setState({ error: null })}>Recarregar painel</button>
      </div>
    );
  }
}
