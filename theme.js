(() => {
    const root = document.documentElement;
    const systemTheme = window.matchMedia('(prefers-color-scheme: light)');
    let preference = null;

    try {
        const saved = localStorage.getItem('portfolio-theme');
        if (saved === 'light' || saved === 'dark') preference = saved;
    } catch (_) { /* Storage may be unavailable in private contexts. */ }

    function updateButton() {
        const button = document.getElementById('themeBtn');
        if (!button) return;
        const light = root.dataset.theme === 'light';
        const english = root.lang.startsWith('en');
        const label = english
            ? (light ? 'Switch to dark mode' : 'Switch to light mode')
            : (light ? 'Activar modo oscuro' : 'Activar modo claro');
        button.setAttribute('aria-label', label);
        button.title = label;
    }

    function applyTheme() {
        root.dataset.theme = preference || (systemTheme.matches ? 'light' : 'dark');
        updateButton();
        document.dispatchEvent(new Event('site-theme-change'));
    }

    // Set the theme before the stylesheet paints the page.
    applyTheme();

    document.addEventListener('DOMContentLoaded', () => {
        updateButton();
        document.getElementById('themeBtn')?.addEventListener('click', () => {
            preference = root.dataset.theme === 'light' ? 'dark' : 'light';
            try { localStorage.setItem('portfolio-theme', preference); } catch (_) { /* Keep the current session choice. */ }
            applyTheme();
        });
    });
    document.addEventListener('site-language-change', updateButton);
    systemTheme.addEventListener('change', () => { if (!preference) applyTheme(); });
    window.addEventListener('storage', (event) => {
        if (event.key !== 'portfolio-theme') return;
        preference = event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : null;
        applyTheme();
    });
})();
