// The extension's page in the Chrome Web Store. Empty until it's been accepted, and everything that links to it waits for that.
export const STORE = '';
// The oldest extension this site works with. Raise it only when the site uses something an older one can't save or send (a change in ops.js or bridge.js),
// not for new sums, which the site brings with it. Raising it asks everyone with an older one to update.
export const NEEDS = '0.49.1';
