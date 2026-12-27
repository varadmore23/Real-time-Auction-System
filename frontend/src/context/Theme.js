import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { App as AntApp, ConfigProvider, theme as antTheme } from 'antd';

const ThemeContext = createContext();
export const useTheme = () => useContext(ThemeContext);

const KEY = 'theme';
const font = "'Archivo Variable', 'Archivo', system-ui, sans-serif";
const shared = { fontFamily: font, fontSize: 15, borderRadius: 8, controlHeight: 40, colorLink: undefined };

const themes = {
  light: {
    algorithm: antTheme.defaultAlgorithm,
    token: {
      ...shared, colorPrimary: '#0f4a38', colorInfo: '#0f4a38', colorSuccess: '#1b7a5c', colorError: '#c42c13', colorWarning: '#b57d00',
      colorTextBase: '#11231c', colorBgBase: '#ffffff', colorBgLayout: '#f1f5f0', colorBorder: '#c3d1c7', colorBorderSecondary: '#d3ded5',
      colorText: '#11231c', colorTextHeading: '#11231c', colorTextSecondary: '#566a60', colorTextDescription: '#566a60', colorTextPlaceholder: '#6f8278',
      colorBgContainerDisabled: '#e6ede6', colorFillTertiary: '#e6ede6', colorFillSecondary: '#dbe5dc', colorTextDisabled: '#7b8d83',
    },
  },
  dark: {
    algorithm: antTheme.darkAlgorithm,
    token: {
      ...shared, colorPrimary: '#ffb81c', colorInfo: '#ffb81c', colorSuccess: '#55c39a', colorError: '#ff8a70', colorWarning: '#ffb81c',
      colorTextBase: '#e8f1eb', colorBgBase: '#071d16', colorBgContainer: '#0d2a20', colorBgElevated: '#113327', colorBorder: '#2a5a47',
      colorBorderSecondary: '#1d4535', colorTextLightSolid: '#241a00', colorText: '#e8f1eb', colorTextHeading: '#e8f1eb', colorTextSecondary: '#9ab3a7', colorTextDescription: '#9ab3a7', colorTextPlaceholder: '#7d978a',
      colorBgContainerDisabled: '#092219', colorFillTertiary: '#092219', colorTextDisabled: '#6d877a',
    },
  },
};

const initial = () => {
  const saved = localStorage.getItem(KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(initial);
  useEffect(() => {
    document.documentElement.dataset.theme = mode;
  }, [mode]);

  const value = useMemo(() => ({
    mode,
    toggle: () => setMode((current) => {
      const next = current === 'dark' ? 'light' : 'dark';
      localStorage.setItem(KEY, next);
      return next;
    }),
  }), [mode]);

  const chosen = themes[mode];
  return (
    <ThemeContext.Provider value={value}>
      <ConfigProvider
        theme={{
          ...chosen,
          components: {
            Button: { fontWeight: 650, primaryShadow: 'none', defaultShadow: 'none', dangerShadow: 'none' },
            Tabs: { titleFontSize: 16, itemActiveColor: 'inherit' },
            Table: { headerBg: 'transparent', headerSplitColor: 'transparent' },
          },
        }}
      >
        <AntApp notification={{ placement: 'bottomLeft', bottom: 24 }} message={{ top: 80 }}>{children}</AntApp>
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}
