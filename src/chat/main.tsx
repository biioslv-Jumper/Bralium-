import React from 'react';
import { createRoot } from 'react-dom/client';
import { ChatApp } from './Chat';
import { initTheme } from '../meet/ui/store';
initTheme();
createRoot(document.getElementById('root')!).render(<ChatApp />);
