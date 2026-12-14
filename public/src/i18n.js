/* Language helper: pages set <html lang="ko"> or <html lang="en">. */
window.LANG = document.documentElement.lang === 'en' ? 'en' : 'ko';
window.L = (ko, en) => (window.LANG === 'en' ? en : ko);
