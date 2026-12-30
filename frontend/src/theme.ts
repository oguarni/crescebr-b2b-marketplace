import { createTheme } from '@mui/material/styles';

/**
 * Below the `md` breakpoint (phones and small tablets, where input is touch),
 * every control is at least 44x44 CSS px, the WCAG 2.5.5 target size. Desktop
 * keeps MUI's denser defaults. A literal media query, because the theme's
 * breakpoint helpers do not exist yet while the theme is being declared.
 */
const TOUCH_SCREEN = '@media (max-width: 899.95px)';
const TOUCH_TARGET = { minWidth: 44, minHeight: 44 } as const;

const theme = createTheme({
  palette: {
    primary: {
      main: '#0446B7', // Brand Blue (from logo) — reserved for actions, links, active nav
      light: '#4F83E8',
      dark: '#03357F',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#01945D', // Brand Green (from logo) — badges, success, growth accent
      light: '#34B97E',
      dark: '#047048',
      contrastText: '#ffffff',
    },
    // Dark enough for white text at 4.5:1 (WCAG AA); MUI's defaults reach 3.1 and 3.9.
    warning: { main: '#b45309' },
    info: { main: '#0369a1' },
    background: {
      default: '#f7f8fa',
      paper: '#ffffff',
    },
    text: {
      primary: '#16191f',
      secondary: '#5b6470',
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: {
      fontFamily: '"Inter", sans-serif',
      fontWeight: 700,
      fontSize: '2.5rem',
      lineHeight: 1.2,
    },
    h2: {
      fontFamily: '"Inter", sans-serif',
      fontWeight: 600,
      fontSize: '2rem',
      lineHeight: 1.3,
    },
    h3: {
      fontFamily: '"Inter", sans-serif',
      fontWeight: 600,
      fontSize: '1.75rem',
      lineHeight: 1.3,
    },
    h4: {
      fontFamily: '"Inter", sans-serif',
      fontWeight: 600,
      fontSize: '1.5rem',
      lineHeight: 1.4,
    },
    h5: {
      fontFamily: '"Inter", sans-serif',
      fontWeight: 600,
      fontSize: '1.25rem',
      lineHeight: 1.4,
    },
    h6: {
      fontFamily: '"Inter", sans-serif',
      fontWeight: 600,
      fontSize: '1.125rem',
      lineHeight: 1.4,
    },
    body1: {
      fontFamily: '"Inter", sans-serif',
      fontSize: '1rem',
      lineHeight: 1.5,
    },
    body2: {
      fontFamily: '"Inter", sans-serif',
      fontSize: '0.875rem',
      lineHeight: 1.5,
    },
    button: {
      fontFamily: '"Inter", sans-serif',
      fontWeight: 500,
      textTransform: 'none',
    },
  },
  components: {
    // The global header is a neutral white surface so the blue + green logo
    // stands out (previously the bar used primary blue, hiding the blue logo).
    // Color is reserved for actions; the chrome stays neutral.
    MuiAppBar: {
      defaultProps: {
        color: 'inherit',
        elevation: 0,
      },
      styleOverrides: {
        root: {
          backgroundColor: '#ffffff',
          color: '#16191f',
          borderBottom: '1px solid #e3e6eb',
        },
      },
    },
    // Variants set the look, not the outline: MUI renders subtitles as <h6> and
    // card titles as <h6>, which made headings jump from level 1 to level 6.
    MuiTypography: {
      defaultProps: {
        variantMapping: { h4: 'h2', h5: 'h2', h6: 'h2', subtitle1: 'p', subtitle2: 'p' },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          textTransform: 'none',
          fontWeight: 500,
          fontSize: '0.875rem',
          padding: '8px 16px',
          [TOUCH_SCREEN]: { minHeight: 44 },
        },
        contained: {
          boxShadow: 'none',
          '&:hover': {
            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: { [TOUCH_SCREEN]: TOUCH_TARGET },
      },
    },
    MuiChip: {
      styleOverrides: {
        clickable: { [TOUCH_SCREEN]: { minHeight: 44 } },
      },
    },
    MuiPaginationItem: {
      styleOverrides: {
        root: { [TOUCH_SCREEN]: TOUCH_TARGET },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          '&:hover': {
            boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
          },
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 8,
          },
        },
      },
    },
  },
  breakpoints: {
    values: {
      xs: 0,
      sm: 600,
      md: 900,
      lg: 1200,
      xl: 1536,
    },
  },
});

export default theme;
