(function () {
  var cards = document.querySelectorAll('.doctor-card');
  var modal = document.getElementById('doctor-modal');
  if (!cards.length || !modal) return;

  var overlay = document.getElementById('doctor-modal-overlay');
  var closeBtn = document.getElementById('doctor-modal-close');
  var modalName = document.getElementById('modal-doctor-name');
  var modalAvatar = document.getElementById('modal-doctor-avatar');
  var modalCerts = document.getElementById('modal-doctor-certs');
  var modalArticle = document.getElementById('modal-doctor-article');
  var modalFeatures = document.getElementById('modal-doctor-features');
  var modalYear = document.getElementById('modal-doctor-year');
  var modalSpecialty = document.getElementById('modal-doctor-specialty');
  var modalAddress = document.getElementById('modal-doctor-address');
  var modalFacebook = document.getElementById('modal-facebook');
  var modalWhatsapp = document.getElementById('modal-whatsapp');
  var modalContact = document.getElementById('modal-contact');
  var lastTrigger = null;

  function openModal(card) {
    lastTrigger = card;
    modalName.textContent = card.dataset.name || '';
    modalAvatar.src = card.querySelector('.doctor-card__avatar').src;
    modalAvatar.alt = card.dataset.name || 'Doctor';
    modalCerts.textContent = card.dataset.certs || '';
    modalArticle.textContent = card.dataset.article || '';
    modalYear.textContent = card.dataset.year || '';
    modalSpecialty.textContent = card.dataset.specialty || '';
    modalAddress.textContent = card.dataset.address || '';
    modalFacebook.href = card.dataset.facebook || '#';
    modalWhatsapp.href = card.dataset.whatsapp || '#';
    modalContact.href = card.dataset.contact || '#';

    modalFeatures.innerHTML = '';
    (card.dataset.features || '').split(',').forEach(function (item) {
      var text = item.trim();
      if (!text) return;
      var li = document.createElement('li');
      li.textContent = text;
      modalFeatures.appendChild(li);
    });

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastTrigger) lastTrigger.focus();
  }

  cards.forEach(function (card) {
    card.addEventListener('click', function () {
      openModal(card);
    });

    card.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openModal(card);
      }
    });
  });

  overlay.addEventListener('click', closeModal);
  closeBtn.addEventListener('click', closeModal);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !modal.hidden) {
      closeModal();
    }
  });
})();
