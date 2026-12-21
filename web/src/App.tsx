import React from "react";
import { AppProvider } from "./contexts/AppContext";
import { AppShell } from "./layout/AppShell";

export const App: React.FC = () => (
  <AppProvider>
    <AppShell />
  </AppProvider>
);

export default App;
