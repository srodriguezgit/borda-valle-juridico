import './styles.css';

const header = document.querySelector<HTMLElement>('#header')!;
const menuButton = document.querySelector<HTMLButtonElement>('.menu-toggle')!;
const mobileNav = document.querySelector<HTMLElement>('#mobile-nav')!;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const navLinks = [...header.querySelectorAll<HTMLAnchorElement>('a[href^="#"]:not(.wordmark)')];
const sections = [...document.querySelectorAll<HTMLElement>('main section[id]')];

function updateHeader() {
  header.classList.toggle('scrolled', window.scrollY > 35);
  const current = [...sections].reverse().find(section => section.getBoundingClientRect().top <= header.offsetHeight + 100);
  const currentId = current?.id === 'metodologia' ? 'servicios' : current?.id;
  navLinks.forEach(link => {
    if (link.hash === `#${currentId}`) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });

function setMenu(open: boolean, restoreFocus = false) {
  header.classList.toggle('menu-open', open);
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  mobileNav.hidden = !open;
  if (restoreFocus) menuButton.focus();
}
menuButton.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
mobileNav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !mobileNav.hidden) setMenu(false, true);
});
document.addEventListener('click', event => {
  if (!mobileNav.hidden && event.target instanceof Node && !header.contains(event.target)) setMenu(false);
});
window.matchMedia('(min-width: 861px)').addEventListener('change', event => { if (event.matches) setMenu(false); });

if ('IntersectionObserver' in window && !reduceMotion.matches) {
  document.documentElement.classList.add('has-reveal');
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  }), { threshold: 0.09, rootMargin: '0px 0px -16px 0px' });
  document.querySelectorAll('.reveal').forEach(element => observer.observe(element));
}

// Native details remain usable even if JavaScript is unavailable.
const serviceItems = [...document.querySelectorAll<HTMLDetailsElement>('.service-item')];
serviceItems.forEach(item => item.addEventListener('toggle', () => {
  if (item.open) serviceItems.forEach(other => { if (other !== item) other.open = false; });
}));

const reviews = [
  { quote: 'Desde la primera reunión me explicaron las opciones, los posibles escenarios y los próximos pasos. Pude tomar una decisión con mucha más tranquilidad.', name: 'Martina R.', role: 'Consulta particular' },
  { quote: 'Valoro haber tenido un trato directo durante todo el proceso. Cada vez que surgió una duda, encontré una explicación clara y una respuesta concreta.', name: 'Diego M.', role: 'Consulta laboral' },
  { quote: 'Encontramos un equipo que entiende cómo funciona nuestra empresa. Nos ayudaron a revisar acuerdos y a tomar decisiones con mayor previsión.', name: 'Carolina P.', role: 'Titular de una empresa' },
];
const reviewMain = document.querySelector<HTMLElement>('.review-main')!;
const stage = document.querySelector<HTMLElement>('.review-stage')!;
const quote = document.querySelector<HTMLElement>('#review-quote')!;
const name = document.querySelector<HTMLElement>('#review-name')!;
const role = document.querySelector<HTMLElement>('#review-role')!;
const dots = [...document.querySelectorAll<HTMLButtonElement>('.review-dot')];
let reviewIndex = 0;
let timer = 0;

// Reserve the height of the largest review so controls do not move between quotes.
function reserveReviewHeight() {
  const copy = stage.cloneNode(true) as HTMLElement;
  copy.removeAttribute('aria-live');
  copy.setAttribute('aria-hidden', 'true');
  copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
  const copyQuote = copy.querySelector('blockquote')!;
  const copyName = copy.querySelector('.review-person span:first-child')!;
  const copyRole = copy.querySelector('.review-person span:last-child')!;
  Object.assign(copy.style, {position:'absolute', visibility:'hidden', pointerEvents:'none', width:`${stage.clientWidth}px`, minHeight:'0', height:'auto'});
  reviewMain.append(copy);
  let height = 0;
  for (const review of reviews) {
    copyQuote.textContent = review.quote;
    copyName.textContent = review.name;
    copyRole.textContent = review.role;
    height = Math.max(height, copy.scrollHeight);
  }
  copy.remove();
  stage.style.minHeight = `${height}px`;
}
reserveReviewHeight();
window.addEventListener('resize', reserveReviewHeight, { passive:true });
document.fonts?.ready.then(reserveReviewHeight);
document.fonts?.addEventListener('loadingdone', reserveReviewHeight);

function selectReview(index: number) {
  reviewIndex = (index + reviews.length) % reviews.length;
  window.clearTimeout(timer);
  dots.forEach((dot, i) => {
    dot.classList.toggle('active', i === reviewIndex);
    if (i === reviewIndex) dot.setAttribute('aria-current', 'true');
    else dot.removeAttribute('aria-current');
  });
  const render = () => {
    const review = reviews[reviewIndex];
    quote.textContent = review.quote;
    name.textContent = review.name;
    role.textContent = review.role;
    stage.classList.remove('changing');
  };
  if (reduceMotion.matches) { render(); return; }
  stage.classList.add('changing');
  timer = window.setTimeout(render, 170);
}
document.querySelector('[data-review-prev]')?.addEventListener('click', () => selectReview(reviewIndex - 1));
document.querySelector('[data-review-next]')?.addEventListener('click', () => selectReview(reviewIndex + 1));
dots.forEach((dot, index) => dot.addEventListener('click', () => selectReview(index)));
let touchStart: { x: number; y: number } | null = null;
reviewMain.addEventListener('touchstart', event => {
  if (event.target instanceof Element && event.target.closest('button')) return;
  const touch = event.changedTouches[0];
  touchStart = { x: touch.clientX, y: touch.clientY };
}, { passive: true });
reviewMain.addEventListener('touchend', event => {
  if (!touchStart) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStart.x;
  const dy = touch.clientY - touchStart.y;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) selectReview(reviewIndex + (dx < 0 ? 1 : -1));
  touchStart = null;
}, { passive: true });
reviewMain.addEventListener('touchcancel', () => { touchStart = null; }, { passive: true });

const form = document.querySelector<HTMLFormElement>('#contact-form')!;
const feedback = document.querySelector<HTMLElement>('#form-feedback')!;
form.addEventListener('submit', event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  feedback.hidden = false;
  feedback.textContent = 'La consulta está lista. Este es un formulario de demostración: no se enviaron ni guardaron tus datos.';
});
form.addEventListener('input', () => { feedback.hidden = true; });
