// Marks a `data-reveal` element once it is on screen; its own styles say what opens then.
const watch = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      target.setAttribute('data-in', '');
      watch.unobserve(target);
    }
  },
  { rootMargin: '0px 0px -25%' },
);
// With reduced motion everything stands open from the start.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
for (const element of document.querySelectorAll('[data-reveal]')) {
  if (still) element.setAttribute('data-in', '');
  else watch.observe(element);
}
