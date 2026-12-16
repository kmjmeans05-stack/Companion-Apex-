import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';

export type DeterministicThemeVariant = 'cyber-emerald' | 'obsidian-slate' | 'high-contrast';
export type DeterministicLayoutDensity = 'compact' | 'comfortable';
export type DiagnosticPanelTab = 'recursion' | 'timemachine' | 'evolution' | 'cohesion' | 'modules';

export interface DeterministicUIState {
  themeVariant: DeterministicThemeVariant;
  layoutDensity: DeterministicLayoutDensity;
  isDiagnosticsExpanded: boolean;
  activeDiagnosticTab: DiagnosticPanelTab;
  manualSerializationRequired: boolean;
}

interface DeterministicUIContextValue extends DeterministicUIState {
  setThemeVariant: (variant: DeterministicThemeVariant) => void;
  setLayoutDensity: (density: DeterministicLayoutDensity) => void;
  setIsDiagnosticsExpanded: (expanded: boolean) => void;
  setActiveDiagnosticTab: (tab: DiagnosticPanelTab) => void;
  setManualSerializationRequired: (required: boolean) => void;
}

const STORAGE_KEY = 'apex_deterministic_ui_state_v1';

const DEFAULT_UI_STATE: DeterministicUIState = {
  themeVariant: 'cyber-emerald',
  layoutDensity: 'comfortable',
  isDiagnosticsExpanded: true,
  activeDiagnosticTab: 'recursion',
  manualSerializationRequired: false,
};

const DeterministicUIContext = createContext<DeterministicUIContextValue | undefined>(undefined);

/**
 * Deterministic UI State Manager:
 * Exclusively handles theme, layout density, diagnostic console visibility, and
 * Component Isolation serialization gate flags — completely isolated from any
 * AI generative logic or prompt engine state.
 */
export const DeterministicUIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [uiState, setUiState] = useState<DeterministicUIState>(() => {
    if (typeof window === 'undefined') return DEFAULT_UI_STATE;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return DEFAULT_UI_STATE;
      const parsed = JSON.parse(raw);
      return {
        themeVariant:
          parsed.themeVariant === 'obsidian-slate' || parsed.themeVariant === 'high-contrast'
            ? parsed.themeVariant
            : 'cyber-emerald',
        layoutDensity: parsed.layoutDensity === 'compact' ? 'compact' : 'comfortable',
        isDiagnosticsExpanded:
          typeof parsed.isDiagnosticsExpanded === 'boolean' ? parsed.isDiagnosticsExpanded : true,
        activeDiagnosticTab:
          parsed.activeDiagnosticTab === 'timemachine' ||
          parsed.activeDiagnosticTab === 'evolution' ||
          parsed.activeDiagnosticTab === 'cohesion' ||
          parsed.activeDiagnosticTab === 'modules'
            ? parsed.activeDiagnosticTab
            : 'recursion',
        manualSerializationRequired:
          typeof parsed.manualSerializationRequired === 'boolean'
            ? parsed.manualSerializationRequired
            : false,
      };
    } catch {
      return DEFAULT_UI_STATE;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(uiState));
      document.documentElement.dataset.apexTheme = uiState.themeVariant;
      document.documentElement.dataset.apexDensity = uiState.layoutDensity;
    } catch {
      // Ignore storage quota restrictions
    }
  }, [uiState]);

  const value = useMemo<DeterministicUIContextValue>(
    () => ({
      ...uiState,
      setThemeVariant: (themeVariant) => setUiState((prev) => ({ ...prev, themeVariant })),
      setLayoutDensity: (layoutDensity) => setUiState((prev) => ({ ...prev, layoutDensity })),
      setIsDiagnosticsExpanded: (isDiagnosticsExpanded) =>
        setUiState((prev) => ({ ...prev, isDiagnosticsExpanded })),
      setActiveDiagnosticTab: (activeDiagnosticTab) =>
        setUiState((prev) => ({ ...prev, activeDiagnosticTab })),
      setManualSerializationRequired: (manualSerializationRequired) =>
        setUiState((prev) => ({ ...prev, manualSerializationRequired })),
    }),
    [uiState]
  );

  return (
    <DeterministicUIContext.Provider value={value}>
      <div
        data-theme-variant={uiState.themeVariant}
        data-layout-density={uiState.layoutDensity}
        className="contents"
      >
        {children}
      </div>
    </DeterministicUIContext.Provider>
  );
};

export function useDeterministicUI(): DeterministicUIContextValue {
  const ctx = useContext(DeterministicUIContext);
  if (!ctx) {
    throw new Error('useDeterministicUI must be used within a DeterministicUIProvider');
  }
  return ctx;
}
