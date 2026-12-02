(function () {
  'use strict';

  /**
   * Sets the current year in every element with the `anio` identifier.
   *
   * @returns {void}
   */
  function initYear() {
    document.querySelectorAll('#anio').forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
  }

  /**
   * Toggles the mobile navigation and closes it after a link is selected.
   *
   * @returns {void}
   */
  function initNav() {
    var toggle = document.querySelector('.nav-toggle');
    var nav = document.querySelector('#nav-principal');
    if (!toggle || !nav) {
      return;
    }

    function setOpen(isOpen) {
      nav.classList.toggle('is-open', isOpen);
      toggle.setAttribute('aria-expanded', String(isOpen));
      var en = document.documentElement.lang === 'en';
      var label = isOpen ? (en ? 'Close menu' : 'Cerrar menú') : (en ? 'Open menu' : 'Abrir menú');
      toggle.setAttribute('aria-label', label);
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setOpen(false);
      });
    });
  }

  /**
   * Filters project cards by category and updates the pressed state of the buttons.
   *
   * @returns {void}
   */
  function initFilters() {
    var buttons = Array.prototype.slice.call(document.querySelectorAll('.filter'));
    var projects = Array.prototype.slice.call(document.querySelectorAll('.project'));
    var note = document.querySelector('#projects-note');
    if (buttons.length === 0 || projects.length === 0) {
      return;
    }

    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        var category = button.getAttribute('data-filter');
        var visible = 0;

        projects.forEach(function (project) {
          var matches = category === 'todos' || project.getAttribute('data-categoria') === category;
          project.hidden = !matches;
          if (matches) {
            visible += 1;
          }
        });

        buttons.forEach(function (other) {
          var active = other === button;
          other.classList.toggle('is-active', active);
          other.setAttribute('aria-pressed', String(active));
        });

        if (note) {
          note.hidden = visible > 0;
        }
      });
    });
  }

  initYear();
  initNav();
  initFilters();
})();
