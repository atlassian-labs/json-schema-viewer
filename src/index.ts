import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './BrowserApp';
import './style.css';

const rootElement = document.getElementById('root');

if (rootElement === null) {
  throw new Error('Could not find the root element.');
}

createRoot(rootElement).render(React.createElement(App));
