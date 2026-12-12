// Anul curent în footer
document.getElementById('an').textContent = new Date().getFullYear();

// Formularul de rezervare – îl legăm de serviciul de email la un pas ulterior.
const form = document.getElementById('rezervare-form');
const status = document.getElementById('form-status');

form.addEventListener('submit', (e) => {
  if (form.getAttribute('action') === '#') {
    e.preventDefault();
    status.textContent = 'Formularul nu este încă conectat (test local).';
  }
});
