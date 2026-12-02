import React from 'react';
import { createRoot } from 'react-dom/client';
import { MeetApp } from './ui/App';
import { initTheme } from './ui/store';
initTheme();
createRoot(document.getElementById('root')!).render(<MeetApp />);
