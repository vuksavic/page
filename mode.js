// Applies the saved or system dark mode before first paint, so it never flashes bright.
// Load it as a plain blocking <script> in <head>: async or defer would let the flash through.
/* eslint-env browser */
try {
  const saved = localStorage.getItem('mode')
  if (saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches) {
    document.documentElement.classList.add('dark')
  }
} catch {}
