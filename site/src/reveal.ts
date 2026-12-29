// Marks what is still below the screen as waiting until it is scrolled to: the lines of a
// `data-rise` element then rise into place, and a `data-reveal` element's own styles say what
// opens. Nothing waits without this script, or with reduced motion.
const watch = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      target.removeAttribute('data-wait');
      watch.unobserve(target);
    }
  },
  { rootMargin: '0px 0px -15%' },
);
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  // Measured first and changed after, so the page is laid out once.
  const below = [...document.querySelectorAll('[data-reveal], [data-rise]')].filter(
    (element) => element.getBoundingClientRect().top >= innerHeight,
  );
  for (const element of below) {
    element.setAttribute('data-wait', '');
    watch.observe(element);
  }
}
