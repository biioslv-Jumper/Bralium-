import React from 'react';
import { createRoot } from 'react-dom/client';
import { allDrawn } from './engine/drawnCache';
import { getState } from './store/store';
import { select } from './store/actions';
import { saveSettings } from './store/ai';
import { App } from './ui/App';

// Acesso de diagnóstico (somente leitura) usado pela área de diagnóstico e pelos testes automatizados.
(window as unknown as { rafaDebug: unknown }).rafaDebug = { getState, drawn: allDrawn, select, saveSettings };

createRoot(document.getElementById('root')!).render(<App />);

declare const __RAFA_TARGET__: string;
// Versão celular/Vercel: service worker para abrir offline e instalar na tela inicial.
if (typeof __RAFA_TARGET__ !== 'undefined' && __RAFA_TARGET__ === 'browser' && 'serviceWorker' in navigator && location.protocol === 'https:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
