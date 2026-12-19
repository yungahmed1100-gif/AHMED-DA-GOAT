import { chromium } from 'playwright-core';

/** Uses the Chrome or Edge already installed, so nothing has to be downloaded. */
export async function launchBrowser(options = {}) {
  const failures = [];
  for (const channel of ['chrome', 'msedge', undefined]) {
    try {
      return await chromium.launch({ ...options, channel });
    } catch (error) {
      failures.push(`${channel ?? 'bundled chromium'}: ${error.message.split('\n')[0]}`);
    }
  }
  throw new Error(`No browser found. Install Chrome, or run "npx playwright-core install chromium".\n${failures.join('\n')}`);
}
