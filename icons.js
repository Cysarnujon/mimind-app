/* Synapse Suite — ícones SVG embutidos (substituem o FontAwesome por CDN).
   Assim o APK funciona 100% offline e sem dependência externa.
   Troca automaticamente todo <i class="fa-..."> presente e os que surgirem depois. */
(function () {
  var S = 'stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"';
  var F = 'fill="currentColor" stroke="none"';
  var ICONS = {
    'arrow-right': '<path d="M4 12h16M13 5l7 7-7 7"/>',
    'arrow-left': '<path d="M20 12H4M11 5l-7 7 7 7"/>',
    'arrow-up': '<path d="M12 20V4M5 11l7-7 7 7"/>',
    'arrow-down': '<path d="M12 4v16M5 13l7 7 7-7"/>',
    'brain': '<circle cx="12" cy="12" r="3.1"/><circle cx="5" cy="6" r="2.1"/><circle cx="19" cy="6" r="2.1"/><circle cx="6" cy="18" r="2.1"/><circle cx="18" cy="18" r="2.1"/><path d="M6.8 7.4 9.7 10M17.2 7.4 14.3 10M7.4 16.4 10 14M16.6 16.4 14 14"/>',
    'clapperboard': '<rect x="3" y="9.5" width="18" height="10.5" rx="2"/><path d="M3.6 9.5 5.2 4.8h15.2L21 9.5M8.2 5 6.7 9.5M13 4.8 11.5 9.5M17.8 5 16.3 9.5"/>',
    'clock': '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    'diagram-project': '<rect x="8" y="3" width="8" height="5" rx="1.5"/><rect x="3" y="16" width="8" height="5" rx="1.5"/><rect x="13" y="16" width="8" height="5" rx="1.5"/><path d="M12 8v3.5M7 16v-2.8h10V16M12 11.5V16"/>',
    'layer-group': '<path d="m12 3.5 9 4.7-9 4.7-9-4.7Z"/><path d="m3.8 12.8 8.2 4.3 8.2-4.3"/><path d="m3.8 16.9 8.2 4.3 8.2-4.3"/>',
    'pen-nib': '<path d="M12 3l4.5 5.5L12 21l-4.5-12.5Z"/><circle cx="12" cy="13" r="1.6"/><path d="M12 14.6V21"/>',
    'shapes': '<rect x="3.5" y="3.5" width="10.5" height="10.5" rx="2"/><circle cx="15.5" cy="15.5" r="5.5"/><path d="M16 3.8 20.2 11H11.8Z"/>',
    'circle': '<circle cx="12" cy="12" r="8.5"/>',
    'clipboard': '<rect x="6" y="4.8" width="12" height="16.7" rx="2"/><rect x="9" y="2.8" width="6" height="3.6" rx="1.4"/><path d="M9.5 11h5M9.5 15h5"/>',
    'square': '<rect x="4.5" y="4.5" width="15" height="15" rx="2"/>',
    'a': '<path d="M4.5 20 9.5 4h5L19.5 20M6.6 14.6h10.8"/>',
    'bezier-curve': '<path d="M5 19C10.5 19 9.5 5 15 5h4"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="5" r="2"/><path d="M5 15v-3.5M19 9V5.5"/>',
    'capsules': '<rect x="3.2" y="8.8" width="17.6" height="6.8" rx="3.4" transform="rotate(-35 12 12.2)"/><path d="m9.8 8.6 3.4 3.4" transform="rotate(-35 12 12)"/>',
    'check': '<path d="m4.5 12.5 5 5L19.5 7"/>',
    'chevron-left': '<path d="m14.5 5-7 7 7 7"/>',
    'chevron-right': '<path d="m9.5 5 7 7-7 7"/>',
    'cloud': '<path d="M7 18.5h10.2a3.8 3.8 0 0 0 .9-7.4 5.6 5.6 0 0 0-10.7 1.1A3.7 3.7 0 0 0 7 18.5Z"/>',
    'code': '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
    'code-branch': '<circle cx="6.5" cy="5" r="2.2"/><circle cx="6.5" cy="19" r="2.2"/><circle cx="17.5" cy="7.5" r="2.2"/><path d="M6.5 7.2v9.6M17.5 9.7c0 3.8-4.6 3.7-7.8 5"/>',
    'compress': '<path d="M9.5 4H4v5.5M14.5 4H20v5.5M9.5 20H4v-5.5M14.5 20H20v-5.5"/>',
    'copy': '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4.6A1.6 1.6 0 0 1 3 13.4V4.6A1.6 1.6 0 0 1 4.6 3h8.8A1.6 1.6 0 0 1 15 4.6V5"/>',
    'diamond': '<path d="M12 3 21 12 12 21 3 12Z"/>',
    'download': '<path d="M12 4v10.5m0 0 4-4m-4 4-4-4"/><path d="M4.5 19.5h15"/>',
    'expand': '<path d="M9.5 4H4v5.5M14.5 4H20v5.5M9.5 20H4v-5.5M14.5 20H20v-5.5"/>',
    'feather': '<path d="M20 4c-6.2.3-12 5-13.4 11.7L4 20l4.3-2.6C15.3 16 19.6 10.2 20 4Z"/><path d="M4.5 19.5 15 9.5"/>',
    'file-code': '<path d="M6 3h7l4 4v14H6Z"/><path d="M13 3v4h4M9.6 12.4 7.8 14.2l1.8 1.8M14.4 12.4l1.8 1.8-1.8 1.8"/>',
    'file-export': '<path d="M6 3h7l4 4v14H6Z"/><path d="M13 3v4h4M12 11v5m0 0 2.2-2.2M12 16l-2.2-2.2"/>',
    'flag': '<path d="M5 21V4m0 1h12.2L14.6 8.4 17.2 12H5"/>',
    'folder-open': '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/><path d="M4.5 12.5h16.2"/>',
    'folder-tree': '<path d="M3.5 6a2 2 0 0 1 2-2h3.6l1.8 2.4h7.6a2 2 0 0 1 2 2V12"/><path d="M3.5 12.5h9.5V20h-9.5Z"/><path d="M16.5 12.5h4M18.5 12.5V20h-5.5"/>',
    'globe': '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5-3.6-8.5s1.2-6.2 3.6-8.5Z"/>',
    'heart': '<path fill="currentColor" stroke="none" d="M12 20.6C7 16.4 3 13.2 3 9.4 3 6.6 5.1 4.5 7.6 4.5c1.8 0 3.4 1 4.4 2.5.9-1.5 2.5-2.5 4.4-2.5 2.5 0 4.6 2.1 4.6 4.9 0 3.8-4 7-9 11.2Z"/>',
    'hexagon': '<path d="M12 3 19.5 7.5v9L12 21l-7.5-4.5v-9Z"/>',
    'image': '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m4.5 18.5 5-5 3.5 3.2 2.6-2.7 3.9 3.6"/>',
    'link': '<path d="M10.5 14.5a4.5 4.5 0 0 0 6.4 0l2.5-2.5a4.5 4.5 0 1 0-6.4-6.4L11.4 7.2"/><path d="M13.5 9.5a4.5 4.5 0 0 0-6.4 0L4.6 12a4.5 4.5 0 1 0 6.4 6.4l1.6-1.6"/>',
    'list-check': '<path d="m3.2 8.2 1.7 1.7 3-3.1M9.5 6.5H20.5M9.5 12.5H20.5M9.5 18.5H20.5"/><path d="m3.2 15.5 1.7 1.7 3-3.1"/>',
    'list-ul': '<path d="M10 6.5h10M10 12h10M10 17.5h10"/><circle cx="5" cy="6.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="5" cy="17.5" r="1.4" fill="currentColor" stroke="none"/>',
    'minus': '<path d="M5 12h14"/>',
    'note-sticky': '<path d="M6 3.5h8L19 8.5v12H6Z"/><path d="M14 3.5v5h5M9 12h6M9 16h6"/>',
    'palette': '<circle cx="12" cy="12" r="8.5"/><circle cx="8.4" cy="9.6" r="1.3" fill="currentColor" stroke="none"/><circle cx="12.2" cy="7.6" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.8" cy="10.2" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.4" cy="15.6" r="1.5"/>',
    'paste': '<rect x="6" y="4.8" width="12" height="16.7" rx="2"/><rect x="9" y="2.8" width="6" height="3.6" rx="1.4"/><path d="m9.3 13.8 1.8 1.8 3.6-3.8"/>',
    'pen': '<path d="m14.5 4.5 5 5L8 21H3v-5Z"/><path d="m12.5 6.5 5 5"/>',
    'play': '<path fill="currentColor" stroke="none" d="M7 4.5v15l13-7.5Z"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'rotate-left': '<path d="M8.5 6 4.8 9.7a1.6 1.6 0 0 0 0 2.3l3.7 3.7"/><path d="M5 10h8a6 6 0 0 1 0 12h-2.5"/>',
    'rotate-right': '<path d="m15.5 6 3.7 3.7a1.6 1.6 0 0 1 0 2.3l-3.7 3.7"/><path d="M19 10h-8a6 6 0 0 0 0 12h2.5"/>',
    'sliders': '<path d="M4 7h8.5M16.5 7H20M4 12h2.5M10.5 12H20M4 17h11M19 17h1"/><circle cx="14.5" cy="7" r="2"/><circle cx="8.5" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
    'star': '<path fill="currentColor" stroke="none" d="m12 3.2 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9Z"/>',
    'table': '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9 9.5v10M15 9.5v10"/>',
    'trash-can': '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
    'xmark': '<path d="M6 6l12 12M18 6 6 18"/>',
    'wand-magic-sparkles': '<path fill="currentColor" stroke="none" d="M10.5 2.8 12 7l4.2 1.5L12 10 10.5 14.2 9 10 4.8 8.5 9 7Z"/><path d="M18.5 12.5l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8Z"/><path d="m4.5 19.5 5.5-5.5"/>',
    'sparkles': '<path fill="currentColor" stroke="none" d="M11 3l1.7 4.8L17.5 9.5l-4.8 1.7L11 16l-1.7-4.8L4.5 9.5l4.8-1.7Z"/><path d="M18.5 13.5l.8 2.3 2.3.8-2.3.8-.8 2.3-.8-2.3-2.3-.8 2.3-.8Z"/><path d="M5 16l.7 2 2 .7-2 .7L5 21.4l-.7-2-2-.7 2-.7Z"/>',
    'target': '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.6"/><path d="M12 2.5V6M12 18v3.5M2.5 12H6M18 12h3.5"/>',
    'vector-square': '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="4 3"/><circle cx="12" cy="12" r="2.4"/>',
    'microphone': '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5v.5a6.5 6.5 0 0 0 13 0v-.5M12 18.5V21M8.5 21h7"/>',
    'paperclip': '<path d="m20 11.5-8.2 8.2a5 5 0 0 1-7.1-7.1L13 4.3a3.3 3.3 0 0 1 4.7 4.7l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7-7"/>',
    'history': '<path d="M4.5 12a7.5 7.5 0 1 1 2.3 5.6M4.5 12H3m1.5 0L4 8"/><path d="M12 7.8V12l3 1.8"/>',
    'lock': '<rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    'share-nodes': '<circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="5.5" r="2.6"/><circle cx="18" cy="18.5" r="2.6"/><path d="M8.3 10.8 15.7 6.7M8.3 13.2l7.4 4.1"/>',
    'bookmark': '<path d="M6.5 3.5h11V21L12 16.8 6.5 21Z"/>',
    'eye': '<path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"/><circle cx="12" cy="12" r="3"/>'
  };
  var NS = 'http://www.w3.org/2000/svg';
  var SEL = 'i.fa-solid, i.fa-regular, i.fa-brands, i.fas, i.far';

  function iconName(el) {
    var cls = (el.className && el.className.baseVal !== undefined) ? el.className.baseVal : String(el.className || '');
    var matches = cls.match(/fa-([a-z0-9-]+)/g);
    return matches ? matches[matches.length - 1].slice(3) : null;
  }
  function replaceOne(el) {
    var name = iconName(el);
    if (!name || !ICONS[name]) return;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.innerHTML = ICONS[name];
    svg.setAttribute('class', 'icon-svg ' + (el.className.baseVal !== undefined ? el.className.baseVal : el.className));
    svg.setAttribute('aria-hidden', 'true');
    el.replaceWith(svg);
  }
  function scan(root) {
    var found = (root || document).querySelectorAll(SEL);
    Array.prototype.forEach.call(found, replaceOne);
  }
  scan(document);

  if (document.body && window.MutationObserver) {
    var observer = new MutationObserver(function (mutations) {
      mutations.forEach(function (mut) {
        Array.prototype.forEach.call(mut.addedNodes, function (node) {
          if (node.nodeType !== 1) return;
          if (node.matches && node.matches(SEL)) replaceOne(node);
          else if (node.querySelectorAll) scan(node);
        });
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
})();
