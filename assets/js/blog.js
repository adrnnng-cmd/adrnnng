// Shared /blog/ behaviour: sticky TOC and the mobile section nav.
// Post-specific data (tables, calculators) stays beside that article.

export function bindSectionNav(root) {
  if (!root || !('IntersectionObserver' in window)) return;
  const links = [...root.querySelectorAll("a[href^='#']")];
  const ids = links.map((a) => a.getAttribute('href').slice(1)).filter((id) => document.getElementById(id));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const id = en.target.id;
      document.querySelectorAll('.toc-card a, .secnav a').forEach((a) => {
        a.classList.toggle('on', a.getAttribute('href') === '#' + id);
      });
    });
  }, { rootMargin: '-18% 0px -70% 0px', threshold: 0 });
  ids.forEach((id) => io.observe(document.getElementById(id)));
}

export function initBlog() {
  bindSectionNav(document.querySelector('.toc-card'));
  bindSectionNav(document.querySelector('.secnav'));
}

initBlog();
