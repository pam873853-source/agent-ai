/** Skrip kecil yang dijalankan sebelum render agar tidak ada kedipan tema. */
export const THEME_STORAGE_KEY = "agentai-theme";
export const themeInitScript = `(function(){try{var p=localStorage.getItem("${THEME_STORAGE_KEY}");if(p!=="light"&&p!=="dark")p="system";var r=p==="system"?(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):p;var d=document.documentElement;d.dataset.theme=r;d.dataset.themePref=p;d.style.colorScheme=r;}catch(e){document.documentElement.dataset.theme="dark";}})();`;
