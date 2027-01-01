// Runs before the page is drawn, so a learner who chose the light look never sees a dark flash.
try {
  if (localStorage.getItem('adultedu:theme') === 'light') document.documentElement.dataset.theme = 'light'
} catch { /* Storage can be blocked. The dark look is used then. */ }
