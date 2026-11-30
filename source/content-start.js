// This file intentionally has no imports so it always runs first. It confirms
// that the extension's content scripts are being injected and that the main
// content script (content.js) either loaded or failed.
console.log('[NTForum Troll Blocker] content-start.js injected on', location.href);

document.documentElement.dataset.ntforumTrollBlocker = 'injected';
