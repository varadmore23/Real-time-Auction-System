import { useTheme } from '../contexts/ThemeContext';

export const useThemeColors = () => {
  const { isDarkMode } = useTheme();

  return {
    // Background colors
    bgPrimary: isDarkMode ? '#010226' : '#fafafa',
    bgSecondary: isDarkMode ? '#011836' : '#fafafa',
    bgTertiary: isDarkMode ? '#012451' : '#fafafa',
    cardBg: isDarkMode ? '#011836' : '#fafafa',
    headerBg: isDarkMode ? '#010226' : '#000000',

    // Text colors
    textPrimary: isDarkMode ? '#effafd' : '#000000',
    textSecondary: isDarkMode ? '#caf0f8' : '#6c757d',
    textTertiary: isDarkMode ? '#90e0ef' : '#6c757d',

    // Border colors
    borderColor: isDarkMode ? '#012451' : '#6c757d',

    // Accent colors
    accentPrimary: isDarkMode ? '#48cae4' : '#ff6b6b',
    accentSecondary: isDarkMode ? '#6c757d' : '#6c757d',
    accentTertiary: isDarkMode ? '#90e0ef' : '#ff6b6b',

    // Status colors
    successColor: isDarkMode ? '#51cf66' : '#51cf66',
    warningColor: isDarkMode ? '#48cae4' : '#FFEB3B',
    errorColor: isDarkMode ? '#6c757d' : '#FF4D4D',
    infoColor: isDarkMode ? '#ade8f4' : '#6c757d',

    // Gradients
    gradientPrimary: isDarkMode 
      ? 'linear-gradient(135deg, #6c757d 0%, #48cae4 100%)'
      : 'linear-gradient(135deg, #000000 0%, #6c757d 100%)',
    gradientSecondary: 'linear-gradient(135deg, #000000 0%, #6c757d 100%)',
    gradientLogin: 'linear-gradient(135deg, #000000 0%, #6c757d 50%, #6c757d 100%)',

    // Shadows
    shadowSm: isDarkMode 
      ? '0 1px 3px 0 rgba(0, 0, 0, 0.5), 0 1px 2px 0 rgba(0, 0, 0, 0.3)'
      : '0 1px 3px 0 rgba(3, 4, 94, 0.1), 0 1px 2px 0 rgba(3, 4, 94, 0.06)',
    shadowMd: isDarkMode
      ? '0 4px 6px -1px rgba(0, 0, 0, 0.5), 0 2px 4px -1px rgba(0, 0, 0, 0.3)'
      : '0 4px 6px -1px rgba(3, 4, 94, 0.1), 0 2px 4px -1px rgba(3, 4, 94, 0.06)',
    shadowLg: isDarkMode
      ? '0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 4px 6px -2px rgba(0, 0, 0, 0.3)'
      : '0 10px 15px -3px rgba(3, 4, 94, 0.1), 0 4px 6px -2px rgba(3, 4, 94, 0.05)',
  };
};


