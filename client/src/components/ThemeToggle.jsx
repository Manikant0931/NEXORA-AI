import React, { useContext } from 'react';
import ThemeContext from '../config/ThemeContext';
import { Moon, Sun } from 'lucide-react';

const ThemeToggle = ({ className = '', placement = 'floating' }) => {
  const { theme, setTheme } = useContext(ThemeContext);
  const toggleTheme = () => setTheme((currentTheme) => currentTheme === 'dark' ? 'light' : 'dark');
  const toggleClass = placement === 'inline' ? 'theme-toggle-inline' : 'theme-toggle-floating';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`${toggleClass} ${placement === 'inline' ? 'site-header-icon-control' : ''} ${className}`.trim()}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
    >
      {theme === 'dark' ? <Sun aria-hidden="true" className="h-4 w-4" /> : <Moon aria-hidden="true" className="h-4 w-4" />}
    </button>
  );
};

export default ThemeToggle;
