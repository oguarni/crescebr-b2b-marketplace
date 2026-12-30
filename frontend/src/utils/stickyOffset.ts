/**
 * `top` for a sticky page header, so it stops below the global app bar instead
 * of sliding underneath it. The offsets are the app bar's height: MUI's toolbar
 * heights plus the 1px border from theme.ts.
 *
 * @example <Box component='header' sx={{ position: 'sticky', ...BELOW_APP_BAR }} />
 */
export const BELOW_APP_BAR = {
  top: { xs: 57, sm: 65 },
  '@media (max-width: 599.95px) and (orientation: landscape)': { top: 49 },
} as const;
