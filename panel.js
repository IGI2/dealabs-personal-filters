(function (root) {
  'use strict';
  function createPanel(document) {
    const element = (tag, attributes = {}, ...children) => {
      const node = document.createElement(tag);
      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
      node.append(...children);
      return node;
    };
    const svgElement = (tag, attributes) => {
      const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
      return node;
    };
    const icon = svgElement('svg', { class: 'brand-icon', viewBox: '0 0 512 512', 'aria-hidden': 'true' });
    icon.append(
      svgElement('rect', { x: 24, y: 24, width: 464, height: 464, rx: 112, fill: '#202425', stroke: '#3b4548', 'stroke-width': 16 }),
      svgElement('path', { d: 'M112 128h288L292 260v112l-72 36V260L112 128Z', fill: '#08a9b8' }),
      svgElement('circle', { cx: 382, cy: 136, r: 38, fill: '#ff6470', stroke: '#202425', 'stroke-width': 14 })
    );
    const header = element('header', {},
      element('div', { class: 'heading' }, icon, element('h2', {}, 'Filtres'),
        element('span', { id: 'rule-count', title: 'Règles actives' })),
      element('button', { id: 'collapse', type: 'button', 'aria-expanded': 'true', 'aria-label': 'Réduire les filtres' }, '−')
    );
    const body = element('div', { class: 'body' },
      element('label', { class: 'master' }, element('input', { id: 'enabled', type: 'checkbox' }), 'Activer le filtrage')
    );
    for (const [key, label, placeholder] of [
      ['titleExclude', 'Titres à exclure', 'terrasse'], ['titleInclude', 'Titres à inclure', 'ordinateur'],
      ['shopExclude', 'Boutiques à exclure', 'Fnac'], ['shopInclude', 'Boutiques à inclure', 'Carrefour']
    ]) {
      body.append(element('fieldset', {}, element('legend', {}, label),
        element('form', { 'data-group': key },
          element('input', { type: 'text', maxlength: 200, 'aria-label': label, placeholder: `Ex. ${placeholder}`, required: '' }),
          element('button', { type: 'submit', 'aria-label': `Ajouter : ${label}` }, '+')),
        element('div', { id: `${key}-list` })));
    }
    body.append(element('div', { class: 'actions' },
      element('button', { id: 'apply', class: 'primary', type: 'button' }, 'Appliquer'),
      element('button', { id: 'reset', type: 'button' }, 'Réinitialiser')),
    element('div', { class: 'meta' },
      element('p', { id: 'status', role: 'status', 'aria-live': 'polite' }, 'Filtres mémorisés sur ce navigateur.'),
      element('p', { id: 'count', 'aria-live': 'polite' }),
      element('p', { id: 'preload', 'aria-live': 'polite' }, 'Préchargement en attente…'),
      element('p', { id: 'diagnostic' })));
    return element('section', { class: 'panel', 'aria-label': 'Filtres personnels Dealabs' }, header, body);
  }
  root.DealabsPanel = { createPanel };
})(globalThis);
