import React from 'react';
import { createRoot } from 'react-dom/client';
import { allDrawn } from './engine/drawnCache';
import { getState } from './store/store';
import { App } from './ui/App';

// Acesso de diagnóstico (somente leitura) usado pela área de diagnóstico e pelos testes automatizados.
(window as unknown as { rafaDebug: unknown }).rafaDebug = { getState, drawn: allDrawn };

createRoot(document.getElementById('root')!).render(<App />);
