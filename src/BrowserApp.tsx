import React from 'react';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import { SchemaApp } from './SchemaApp';
import { getViewPathRoutingMode, normalizeInitialRoute } from './routing-mode';

export const App: React.FC = () => {
   const mode = getViewPathRoutingMode();
   normalizeInitialRoute(window.location, window.history, mode);
   const Router = mode === 'fragment' ? HashRouter : BrowserRouter;

   return (
      <Router>
         <SchemaApp />
      </Router>
   );
};
