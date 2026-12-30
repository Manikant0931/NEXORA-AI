import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.jsx';
import { ClerkProvider } from '@clerk/clerk-react'
import ThemeContext from './config/ThemeContext.jsx';


const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

if (!PUBLISHABLE_KEY) {
  throw new Error('Missing Publishable Key')
}

export const AppRoot = () => {
  const [theme, setTheme] = useState(() => {
    const savedTheme = window.localStorage.getItem('nexora-theme');
    return savedTheme === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem('nexora-theme', theme);
  }, [theme]);

  const isLight = theme === 'light';
  const appearance = {
    variables: {
      colorPrimary: isLight ? '#1e293b' : '#f4f4f5',
      colorTextOnPrimaryBackground: isLight ? '#ffffff' : '#09090b',
      colorBackground: isLight ? '#ffffff' : '#171d26',
      colorText: isLight ? '#0f172a' : '#f1f5f9',
      colorTextSecondary: isLight ? '#475569' : '#94a3b8',
      colorInputBackground: isLight ? '#f8fafc' : '#11151b',
      colorInputText: isLight ? '#202428' : '#e8eaec',
      borderRadius: '12px',
      fontFamily: 'DM Sans, sans-serif',
    },
  };

  return (
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} appearance={appearance}>
      <ThemeContext.Provider value={{ theme, setTheme }}>
        <BrowserRouter>
          <App theme={theme} setTheme={setTheme} />
        </BrowserRouter>
      </ThemeContext.Provider>
    </ClerkProvider>
  );
};

createRoot(document.getElementById('root')).render(<AppRoot />);
