import React from 'react';
import { createRoot } from 'react-dom/client';
import { MeetApp } from './ui/App';
// Meet Flare: modo escuro é o padrão da marca
document.documentElement.dataset.theme = 'dark';
createRoot(document.getElementById('root')!).render(<MeetApp />);
