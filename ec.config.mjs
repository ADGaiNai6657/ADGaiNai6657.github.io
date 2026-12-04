import { pluginFramesTexts } from '@expressive-code/plugin-frames';
import { pluginLineNumbers } from '@expressive-code/plugin-line-numbers';
import { defineEcConfig } from 'astro-expressive-code';
import { defaultLocale, messages } from './src/i18n/messages.ts';

pluginFramesTexts.addLocale(defaultLocale, messages.content.code);

export default defineEcConfig({
  defaultLocale,
  themes: ['github-light', 'github-dark'],
  themeCssSelector: (theme) => `[data-theme="${theme.type}"]`,
  plugins: [pluginLineNumbers()],
  defaultProps: { showLineNumbers: true, wrap: false },
  frames: {
    showCopyToClipboardButton: true,
    extractFileNameFromCode: false,
    removeCommentsWhenCopyingTerminalFrames: false,
  },
  styleOverrides: {
    borderRadius: '0',
    codeFontFamily: 'var(--font-mono)',
    codeFontSize: '0.875rem',
    frames: { shadowColor: 'transparent' },
  },
});
