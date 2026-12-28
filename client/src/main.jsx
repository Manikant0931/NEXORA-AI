// import { createRoot } from 'react-dom/client'
// import './index.css'
// import App from './App.jsx'
// import { BrowserRouter } from 'react-router-dom'

// createRoot(document.getElementById('root')).render(
//   <BrowserRouter>
//       <App />

//   </BrowserRouter>,
  
// )



import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.jsx';
import { ClerkProvider } from '@clerk/clerk-react'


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
      colorPrimary: '#6f879f',
      colorBackground: isLight ? '#ffffff' : '#1c2023',
      colorText: isLight ? '#202428' : '#e8eaec',
      colorTextSecondary: isLight ? '#59636b' : '#b0b4b8',
      colorInputBackground: isLight ? '#f7f8f9' : '#1a1e21',
      colorInputText: isLight ? '#202428' : '#e8eaec',
      borderRadius: '12px',
      fontFamily: 'DM Sans, sans-serif',
    },
  };

  return (
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} appearance={appearance}>
      <BrowserRouter>
        <App theme={theme} setTheme={setTheme} />
      </BrowserRouter>
    </ClerkProvider>
  );
};

createRoot(document.getElementById('root')).render(<AppRoot />);
