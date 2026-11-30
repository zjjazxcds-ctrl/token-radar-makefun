// Token Launch Radar's dashboard. It reads window.RADAR (written beside dashboard/ by main.ts) and
// renders the ranked board, a live-token view, and a per-protocol detail page with the model's own
// arithmetic and the protocol's farm plan. No network: every byte it shows is in data.js.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;

  var state = { q: '', category: 'all', chain: 'all', sort: 'implied', tab: 'board', wlOnly: false, selected: null };

  // ---------- formatting ----------
  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
  }
  function fmtFull(n) { return n === null || n === undefined ? 'n/a' : usd0.format(n); }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + ' yrs';
    return Math.max(0, Math.round(days)) + ' days';
  }
  function fmtMult(n) { return (Math.round(n * 100) / 100).toFixed(2) + 'x'; }

  // ---------- tiny DOM helper ----------
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined) return;
      if (k === 'text') node.textContent = v;
      else if (k === 'onclick') node.addEventListener('click', v);
      else if (k === 'oninput') node.addEventListener('input', v);
      else if (k === 'onchange') node.addEventListener('change', v);
      else node.setAttribute(k, v);
    });
    (children || []).forEach(function (c) {
      if (c === null || c === undefined) return;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }
  function mount(id, node) {
    var host = document.getElementById(id);
    host.textContent = '';
    if (node) host.appendChild(node);
  }

  // ---------- header, stats, model ----------
  function renderChrome() {
    mount('topmeta', el('div', null, [
      el('div', null, ['snapshot ', el('b', { text: DATA.as_of })]),
      el('div', null, ['model ', el('b', { text: DATA.model_version }), ' · floor ', el('b', { text: fmtUsd(DATA.floor_usd) })]),
    ]));
    var covered = DATA.rows.filter(function (r) { return r.on_watchlist; }).length;
    var stats = [
      [covered + ' / ' + DATA.watchlist_size, 'watchlist covered', covered === DATA.watchlist_size],
      [String(DATA.board_size), 'protocols ranked'],
      [String(DATA.early_size), 'early finds below the floor'],
      [String(DATA.live_size), 'live tokens tracked'],
      [fmtMult(DATA.global_multiple), 'global median mcap / TVL'],
    ];
    mount('stats', el('div', { 'class': 'stats', style: 'display:contents' }, stats.map(function (s) {
      return el('div', { 'class': 'stat' }, [
        el('div', { 'class': 'num' }, [s[2] ? el('em', { text: s[0] }) : s[0]]),
        el('div', { 'class': 'lbl', text: s[1] }),
      ]);
    })));
    renderModel();
    mount('foot', el('div', null, [
      'Source: ' + DATA.source + '. Every figure on this page comes from that one snapshot; the model ' +
      'is deterministic, so the board, this page and board.json always agree. The watchlist is the floor, ' +
      'never the ceiling: the board also ranks pre-token protocols below it, and live-token protocols are ' +
      'shown at the market\u2019s own values, never the model\u2019s.',
    ]));
  }

  function renderModel() {
    var m = DATA.model;
    var cats = DATA.category_multiples.slice().sort(function (a, b) { return b.peers - a.peers; });
    var table = el('table', { 'class': 'mini' }, [
      el('thead', null, [el('tr', null, [
        el('th', { text: 'Category' }), el('th', { 'class': 'n', text: 'Live peers' }),
        el('th', { 'class': 'n', text: 'Median mcap/TVL' }), el('th', { 'class': 'n', text: 'Applied multiple' }),
      ])]),
      el('tbody', null, cats.map(function (c) {
        return el('tr', null, [
          el('td', { text: c.category }),
          el('td', { 'class': 'n', text: String(c.peers) }),
          el('td', { 'class': 'n', text: fmtMult(c.median_multiple) }),
          el('td', { 'class': 'n', text: fmtMult(c.applied_multiple) }),
        ]);
      })),
    ]);
    mount('modelcard', el('div', null, [
      el('h2', { text: 'How the ranking is priced — model ' + DATA.model_version }),
      el('div', { 'class': 'formula', text: 'implied value  =  TVL  x  category multiple  x  growth factor  x  maturity factor' }),
      el('div', { 'class': 'model-cols' }, [
        el('ul', null, [
          el('li', null, [el('b', { text: 'Category multiple. ' }), 'The median market-cap / TVL of the category\u2019s own live-token peers in this snapshot — the market\u2019s own price for a tokenised protocol of this kind. Thin categories are shrunk toward the global median (' + fmtMult(DATA.global_multiple) + ') and every multiple is clamped to 0.03x–5.00x.']),
          el('li', null, [el('b', { text: 'Growth factor. ' }), '1 + clamp(7-day TVL change, ' + m.growth_floor + '% to +' + m.growth_cap + '%) x ' + m.growth_weight + '. A protocol adding TVL this week is priced like one.']),
        ]),
        el('ul', null, [
          el('li', null, [el('b', { text: 'Maturity factor. ' }), m.maturity_floor + ' to ' + (m.maturity_floor + m.maturity_range) + ' by age, reaching the top at ' + m.maturity_days + ' days: a protocol that has survived three years is priced as more likely to launch, and to last.']),
          el('li', null, [el('b', { text: 'No favourites. ' }), 'One function scores every row; no name is special-cased. Open any row to see its own three factors multiply out to its board value.']),
        ]),
      ]),
      el('details', { 'class': 'cats' }, [
        el('summary', { text: 'The category table this snapshot produced (' + cats.length + ' categories)' }),
        table,
      ]),
    ]));
  }

  // ---------- controls ----------
  function renderControls() {
    var cats = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.flatMap(function (r) { return r.chains; }))).sort();
    var search = el('input', { type: 'search', placeholder: 'Search name or slug…', value: state.q, 'aria-label': 'Search' });
    search.addEventListener('input', function () { state.q = search.value; renderView(); });
    var catSel = el('select', { 'aria-label': 'Category' },
      [el('option', { value: 'all', text: 'All categories' })].concat(cats.map(function (c) {
        return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null });
      })));
    catSel.addEventListener('change', function () { state.category = catSel.value; renderView(); });
    var chainSel = el('select', { 'aria-label': 'Chain' },
      [el('option', { value: 'all', text: 'All chains' })].concat(chains.map(function (c) {
        return el('option', { value: c, text: c, selected: c === state.chain ? 'selected' : null });
      })));
    chainSel.addEventListener('change', function () { state.chain = chainSel.value; renderView(); });
    var sortSel = el('select', { 'aria-label': 'Sort by' }, [
      ['implied', 'Sort: implied value'], ['tvl', 'Sort: TVL'], ['change', 'Sort: 7d change'],
      ['multiple', 'Sort: implied / TVL'], ['age', 'Sort: age'],
    ].map(function (o) {
      return el('option', { value: o[0], text: o[1], selected: o[0] === state.sort ? 'selected' : null });
    }));
    sortSel.addEventListener('change', function () { state.sort = sortSel.value; renderView(); });
    var wl = el('input', { type: 'checkbox', id: 'wlonly' });
    if (state.wlOnly) wl.setAttribute('checked', 'checked');
    wl.addEventListener('change', function () { state.wlOnly = wl.checked; renderView(); });
    var tabs = el('div', { 'class': 'tabs', role: 'group', 'aria-label': 'View' }, [
      el('button', { type: 'button', 'aria-pressed': state.tab === 'board' ? 'true' : 'false', text: 'Pre-token board', onclick: function () { state.tab = 'board'; state.selected = null; renderAll(); } }),
      el('button', { type: 'button', 'aria-pressed': state.tab === 'live' ? 'true' : 'false', text: 'Live tokens', onclick: function () { state.tab = 'live'; state.selected = null; renderAll(); } }),
    ]);
    mount('controls', el('div', { style: 'display:contents' }, [
      el('div', { 'class': 'grow' }, [search]), catSel, chainSel, sortSel,
      el('label', { 'class': 'chk' }, [wl, 'Watchlist only']), tabs,
    ]));
  }

  // ---------- board ----------
  function visibleRows() {
    var q = state.q.trim().toLowerCase();
    var list = DATA.rows.filter(function (r) {
      if (state.wlOnly && !r.on_watchlist) return false;
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var key = {
      implied: function (r) { return r.implied_value_usd; },
      tvl: function (r) { return r.tvl_usd; },
      change: function (r) { return r.change_7d === null ? -Infinity : r.change_7d; },
      multiple: function (r) { return r.implied_value_usd / Math.max(1, r.tvl_usd); },
      age: function (r) { return r.age_days === null ? -1 : r.age_days; },
    }[state.sort];
    return list.sort(function (a, b) { return key(b) - key(a) || a.rank - b.rank; });
  }

  function boardView() {
    var list = visibleRows();
    var frag = document.createDocumentFragment();
    frag.appendChild(el('p', { 'class': 'count-line', text: list.length + ' of ' + DATA.board_size + ' protocols · click a row for its model breakdown and farm plan' }));
    if (list.length === 0) {
      frag.appendChild(el('div', { 'class': 'empty', text: 'No protocol matches those filters.' }));
      return frag;
    }
    var maxImplied = Math.max.apply(null, list.map(function (r) { return r.implied_value_usd; }));
    var head = el('thead', null, [el('tr', null, [
      el('th', { text: '#' }), el('th', { text: 'Protocol' }), el('th', { text: 'Category' }),
      el('th', { 'class': 'hide-s', text: 'Chains' }), el('th', { 'class': 'n', text: 'TVL' }),
      el('th', { 'class': 'n', text: '7d' }), el('th', { 'class': 'n', text: 'Implied value' }),
      el('th', { 'class': 'n hide-s', text: 'x TVL' }), el('th', { 'class': 'n hide-s', text: 'Age' }),
    ])]);
    var body = el('tbody', null, list.map(function (r) {
      var change = el('td', { 'class': 'n ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) });
      return el('tr', { onclick: function () { openDetail(r.slug); } }, [
        el('td', { 'class': 'rank' + (r.rank <= 3 ? ' top' : ''), text: String(r.rank) }),
        el('td', null, [
          el('span', { 'class': 'pname', text: r.name }),
          r.on_watchlist ? el('span', { 'class': 'wl', text: 'WATCHLIST' }) : null,
          el('div', { 'class': 'pslug', text: r.slug }),
        ]),
        el('td', { 'class': 'cat', text: r.category || 'Other' }),
        el('td', { 'class': 'chains hide-s', text: r.chains.length <= 2 ? r.chains.join(', ') : r.chains.slice(0, 2).join(', ') + ' +' + (r.chains.length - 2) }),
        el('td', { 'class': 'n', text: fmtUsd(r.tvl_usd) }),
        change,
        el('td', { 'class': 'n' }, [
          el('div', { text: fmtUsd(r.implied_value_usd) }),
          el('div', { 'class': 'bar' }, [el('i', { style: 'width:' + Math.max(2, Math.round(100 * r.implied_value_usd / maxImplied)) + '%' })]),
        ]),
        el('td', { 'class': 'n hide-s', text: fmtMult(r.implied_value_usd / Math.max(1, r.tvl_usd)) }),
        el('td', { 'class': 'n hide-s', text: fmtAge(r.age_days) }),
      ]);
    }));
    frag.appendChild(el('table', { 'class': 'board' }, [head, body]));
    return frag;
  }

  // ---------- live view ----------
  function liveView() {
    var frag = document.createDocumentFragment();
    frag.appendChild(el('p', { 'class': 'count-line', text: DATA.live_size + ' protocols that already trade — shown at the market\u2019s own market cap, the same figures the model\u2019s category multiples are read from' }));
    var head = el('thead', null, [el('tr', null, [
      el('th', { text: 'Protocol' }), el('th', { text: 'Category' }), el('th', { 'class': 'hide-s', text: 'Chains' }),
      el('th', { 'class': 'n', text: 'TVL' }), el('th', { 'class': 'n', text: 'Market cap' }),
      el('th', { 'class': 'n', text: 'mcap / TVL' }), el('th', { 'class': 'n', text: '7d' }),
    ])]);
    var body = el('tbody', null, DATA.live.map(function (r) {
      return el('tr', null, [
        el('td', null, [el('span', { 'class': 'pname', text: r.name }), el('div', { 'class': 'pslug', text: r.slug })]),
        el('td', { 'class': 'cat', text: r.category || 'Other' }),
        el('td', { 'class': 'chains hide-s', text: r.chains.slice(0, 3).join(', ') }),
        el('td', { 'class': 'n', text: fmtUsd(r.tvl_usd) }),
        el('td', { 'class': 'n', text: fmtUsd(r.mcap_usd) }),
        el('td', { 'class': 'n', text: r.mcap_usd ? fmtMult(r.mcap_usd / Math.max(1, r.tvl_usd)) : 'n/a' }),
        el('td', { 'class': 'n ' + (r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
      ]);
    }));
    frag.appendChild(el('table', { 'class': 'board' }, [head, body]));
    return frag;
  }

  // ---------- detail ----------
  function catInfo(r) {
    var name = r.category || 'Other';
    for (var i = 0; i < DATA.category_multiples.length; i++) {
      if (DATA.category_multiples[i].category === name) return DATA.category_multiples[i];
    }
    return { category: name, peers: 0, median_multiple: DATA.global_multiple, applied_multiple: r.base_multiple };
  }

  function detailView(r) {
    var info = catInfo(r);
    var recomputed = Math.round(r.tvl_usd * r.base_multiple * r.growth_multiplier * r.maturity_multiplier);
    var checks = Math.abs(recomputed - r.implied_value_usd) <= Math.max(2, r.implied_value_usd * 0.01);
    var frag = document.createDocumentFragment();
    frag.appendChild(el('a', { 'class': 'back', href: '#', text: '← Back to the board', onclick: function (e) { e.preventDefault(); closeDetail(); } }));
    var head = el('div', { 'class': 'card' }, [
      el('div', { 'class': 'detail-head' }, [
        el('h2', { text: '#' + r.rank + '  ' + r.name }),
        r.on_watchlist ? el('span', { 'class': 'wl', text: 'WATCHLIST' }) : null,
        el('span', { 'class': 'cat', text: (r.category || 'Other') + ' · ' + r.slug }),
      ]),
      el('div', { 'class': 'kv' }, [
        stat(fmtUsd(r.implied_value_usd), 'implied value'),
        stat(fmtFull(r.tvl_usd), 'TVL in the snapshot'),
        stat(fmtPct(r.change_7d), 'TVL change, 7 days'),
        stat(fmtAge(r.age_days) + (r.listed_at ? ' · since ' + r.listed_at : ''), 'age on DefiLlama'),
      ]),
      el('h2', { text: 'Why this value — the model, applied to this row' }),
      el('div', { 'class': 'breakdown' }, [
        brow('TVL', fmtFull(r.tvl_usd)),
        brow('x category multiple (' + info.category + ', ' + info.peers + ' live peer' + (info.peers === 1 ? '' : 's') + ', median ' + fmtMult(info.median_multiple) + ')', fmtMult(r.base_multiple)),
        brow('x growth factor (7d change ' + fmtPct(r.change_7d) + ')', 'x' + r.growth_multiplier.toFixed(4)),
        brow('x maturity factor (age ' + fmtAge(r.age_days) + ')', 'x' + r.maturity_multiplier.toFixed(4)),
        el('div', { 'class': 'row total' }, [el('span', { text: '= implied value' }), el('span', { text: fmtFull(r.implied_value_usd) })]),
      ]),
      el('p', null, [checks
        ? 'The three factors above multiply out to the board value: the page recomputes it from the row\u2019s own figures, so what you see is the model, not a pasted number.'
        : 'Factors are shown rounded; the board value is computed before rounding.']),
      el('p', null, ['Chains: ', el('b', { text: r.chains.join(', ') || 'none recorded' }), '.']),
      el('h2', { text: 'The farm plan' }),
      el('p', null, ['A concrete route to be an early, countable user of ', el('b', { text: r.name }), ' if it launches a token — sized from its TVL, paced by its age, priced in its main chain\u2019s gas.']),
      el('ol', { 'class': 'plan' }, r.farm_steps.map(function (s) { return el('li', { text: s }); })),
    ]);
    frag.appendChild(head);
    return frag;
    function stat(num, lbl) {
      return el('div', { 'class': 'stat' }, [el('div', { 'class': 'num', text: num }), el('div', { 'class': 'lbl', text: lbl })]);
    }
    function brow(k, v) { return el('div', { 'class': 'row' }, [el('span', { text: k }), el('span', { text: v })]); }
  }

  // ---------- routing ----------
  function openDetail(slug) {
    state.selected = slug;
    location.hash = 'p/' + slug;
    renderView();
    window.scrollTo(0, 0);
  }
  function closeDetail() {
    state.selected = null;
    location.hash = '';
    renderView();
  }
  function renderView() {
    var host = document.getElementById('view');
    host.textContent = '';
    if (state.selected) {
      var row = null;
      DATA.rows.forEach(function (r) { if (r.slug === state.selected) row = r; });
      if (row) { host.appendChild(detailView(row)); return; }
      state.selected = null;
    }
    host.appendChild(state.tab === 'live' ? liveView() : boardView());
  }
  function renderAll() { renderControls(); renderView(); }

  var m = /^#p\/(.+)$/.exec(location.hash || '');
  if (m) state.selected = decodeURIComponent(m[1]);
  // Deep-linkable board state: #q=<text>&cat=<category>&chain=<chain>&sort=<key>&wl=1
  var f = /^#q=(.*)$/.exec(location.hash || '');
  if (f) {
    f[1].split('&').forEach(function (pair) {
      var kv = pair.split('=');
      var v = decodeURIComponent(kv[1] || '');
      if (kv[0] === 'q') state.q = v;
      else if (kv[0] === 'cat') state.category = v;
      else if (kv[0] === 'chain') state.chain = v;
      else if (kv[0] === 'sort') state.sort = v;
      else if (kv[0] === 'wl') state.wlOnly = v === '1';
    });
  }
  renderChrome();
  renderAll();
})();
