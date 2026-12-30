/**
 * Client provider stack, so the root layout can stay a server component.
 *
 * Order is load-bearing: the settings, the timer and the store all read the signed-in user; the
 * settings also put the account's world on screen, so they sit inside the theme; and the store is
 * mounted above the app chrome because the running-session bar writes a work log from outside any
 * page. `AccountBoundary` is innermost: it remounts the pages, never the providers, when a
 * different account signs in.
 */
"use client";

import type { ReactNode } from "react";
import AccountBoundary from "../components/AccountBoundary";
import { AuthProvider } from "../hooks/useAuth";
import { SettingsProvider } from "../hooks/useSettings";
import { TaskStoreProvider } from "../hooks/useTaskStore";
import { ThemeProvider } from "../hooks/useTheme";
import { TimerProvider } from "../hooks/useTimer";

const Providers = ({ children }: { children: ReactNode }) => (
  <ThemeProvider>
    <AuthProvider>
      <SettingsProvider>
        <TimerProvider>
          <TaskStoreProvider>
            <AccountBoundary>{children}</AccountBoundary>
          </TaskStoreProvider>
        </TimerProvider>
      </SettingsProvider>
    </AuthProvider>
  </ThemeProvider>
);

export default Providers;
