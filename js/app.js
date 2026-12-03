const loungers = document.querySelectorAll('.lounger');
const availableCount = document.getElementById('available-count');

loungers.forEach((lounger) => {
  lounger.addEventListener('click', () => {
    const claimed = lounger.getAttribute('aria-pressed') === 'true';
    lounger.setAttribute('aria-pressed', String(!claimed));
    availableCount.textContent = document.querySelectorAll('.lounger[aria-pressed="false"]').length;
  });
});
