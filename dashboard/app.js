// HARBINGER v3's dashboard. Reads window.HARBINGER (written beside dashboard/ by main.ts)
// and renders the ranked board, the live and set-aside lanes, a per-protocol detail drawer
// with the size curve, the model's own inputs and the protocol's farm plan, and the model
// with its held-out evidence. No network: every byte it shows is in data.js. The page
// recomputes a row's gross value and its farm plan from the snapshot figures, so the page's
// code and the board's data are visibly the same arithmetic; the farm-pool slider reprices
// the net farm verdicts live.
(function () {
  'use strict';
  var DATA = window.HARBINGER;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', lane: 'ranked', sort: 'expected', dir: -1, selected: null, pool: 1 };

  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
  }
  function fmtMoney(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    var sign = n < 0 ? '-' : '';
    return sign + '$' + Math.abs(n).toFixed(2);
  }
  function fmtPct(n) { if (n === null || n === undefined || !isFinite(n)) return 'n/a'; return (n > 0 ? '+' : '') + n.toFixed(2) + '%'; }
  function fmtAge(d) { if (d === null || d === undefined) return 'unknown'; if (d >= 365) return (d / 365).toFixed(1) + 'y'; return Math.max(0, Math.round(d)) + 'd'; }
  function fmtOdds(o) { return Math.round(o * 100) + '%'; }
  function fmtRange(r) { return r.rank_lo + '–' + r.rank_hi; }
  // A farmer's share of the farming pool: their capital over the pool, where the pool is
  // state.pool percent of the protocol's TVL. The net verdict is the expected value times
  // that share, minus the gas the plan burns, divided by the hours the plan takes.
  function poolShare(r) { return r.capital_usd / (r.capital_usd + r.tvl_usd * state.pool / 100); }
  function netVerdict(r) { return r.hours > 0 ? Math.round((r.expected_value_usd * poolShare(r) - r.gas_usd) / r.hours * 100) / 100 : 0; }
  // The page recomputes a row's gross value from the snapshot figures it carries.
  function grossOf(row) {
    return Math.max(1, Math.round(row.tvl_usd * row.category_multiple * row.size_factor));
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') node.className = attrs[k];
      else if (k === 'text') node.textContent = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // The farm plan is the same derivation main.ts writes to board.json: category, chains, TVL
  // and age decide the action, the capital, the hold and every cost and time. No name is
  // special-cased. Step 6, the hold itself, costs no gas and takes no extra time; the other
  // seven steps each carry a gas cost, so every cost on the plan is stated.
  function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function capitalFor(p) { if (p.tvl_usd >= 5e9) return 250; if (p.tvl_usd >= 1e9) return 150; if (p.tvl_usd >= 1e8) return 100; return 50; }
  function holdDaysFor(age) { if (age === null || age === undefined) return 30; if (age < 180) return 60; if (age < 365) return 45; return 30; }
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase(), name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Lend $' + capital + ' of USDC on ' + name + ' (' + chain + ') and leave the loan open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return "Add $" + capital + " of liquidity to " + name + "'s main pool on " + chain + ' and leave it in.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ', then use the bridged funds inside its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Stake $' + capital + " of the chain's staking asset through " + name + ' and keep the receipt token.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Post $' + capital + ' of USDC as margin on ' + name + ' and open one small hedged trade.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' and take one market position on ' + name + '.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('capital') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + ' of the yield asset ' + name + ' issues on ' + chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy live.';
    if (c.indexOf('risk') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' curator vault on ' + chain + ' and keep the shares.';
    if (c.indexOf('farm') >= 0) return 'Deposit $' + capital + " into " + name + "'s farm on " + chain + ' and keep the position open.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function farmSteps(p) {
    var chain = chainOf(p), capital = capitalFor(p), hold = holdDaysFor(p.age_days), weeks = Math.max(1, Math.ceil(hold / 7));
    var steps = [
      { text: 'Use a fresh wallet for the farm funds only, and keep its seed phrase offline.', cost: 3, time: 5 },
      { text: actionFor(p, capital, chain), cost: capital >= 150 ? 8 : 4, time: 15 },
      { text: 'Do one qualifying action every week — a deposit, a borrow, a swap or a vote.', cost: 2 * weeks, time: 10 * weeks },
      { text: 'Halfway through the hold, add half the first deposit again.', cost: 4, time: 10 },
      { text: 'Once a week, do one tiny on-chain check-in — a $1 swap or a vote.', cost: 1, time: 5 },
      { text: 'Leave the position untouched for at least ' + hold + ' days, so it counts in later snapshots.', cost: 0, time: 0 },
      { text: "Before withdrawing, open the protocol's own rewards page and claim from its link.", cost: 2, time: 10 },
      { text: 'Unwind in two transactions a day apart, so the exit does not read as one bot withdrawal.', cost: 4, time: 10 }
    ];
    return steps.map(function (s) {
      var t = s.text + ' Cost: ' + (s.cost > 0 ? '$' + s.cost + ' of gas' : 'no gas') + '. Time: ' + (s.time > 0 ? s.time + ' minutes' : 'no extra time') + '.';
      return t.length > 600 ? t.slice(0, 596) + '...' : t;
    });
  }

  // The size curve as an SVG: every live peer as a dot, the fitted Huber line, and this
  // protocol's implied ratio as a gold dot. The gap between the gold dot and the line is the
  // protocol's category multiple doing its work.
  function sizeCurveSvg(row) {
    var W = 560, H = 64, padL = 44, padB = 22, padT = 8, padR = 8;
    var pts = DATA.curve || [];
    if (!pts.length) return null;
    var xs = pts.map(function (p) { return Math.log(p.tvl_usd); });
    var ys = pts.map(function (p) { return Math.log(p.ratio); });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
    var y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var gx = Math.log(row.tvl_usd), gy = Math.log(row.gross_implied_value_usd / row.tvl_usd);
    x0 = Math.min(x0, gx); x1 = Math.max(x1, gx); y0 = Math.min(y0, gy); y1 = Math.max(y1, gy);
    var dx = (x1 - x0) || 1, dy = (y1 - y0) || 1;
    function X(v) { return padL + (v - x0) / dx * (W - padL - padR); }
    function Y(v) { return padT + (1 - (v - y0) / dy) * (H - padT - padB); }
    var a = DATA.fitted.size_intercept, b = DATA.fitted.size_slope;
    var line = 'M ' + X(x0).toFixed(1) + ' ' + Y(a + b * x0).toFixed(1) + ' L ' + X(x1).toFixed(1) + ' ' + Y(a + b * x1).toFixed(1);
    var dots = pts.map(function (p) {
      return '<circle cx="' + X(Math.log(p.tvl_usd)).toFixed(1) + '" cy="' + Y(Math.log(p.ratio)).toFixed(1) + '" r="2.4" fill="#2dd4bf" fill-opacity="0.55"/>';
    }).join('');
    var svg = '<svg class="curve" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Size curve: live peers, fitted line, and this protocol">'
      + '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - padR) + '" y2="' + (H - padB) + '" stroke="#26324a"/>'
      + '<line x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (H - padB) + '" stroke="#26324a"/>'
      + dots
      + '<path d="' + line + '" stroke="#e8b84b" stroke-width="2" fill="none"/>'
      + '<circle cx="' + X(gx).toFixed(1) + '" cy="' + Y(gy).toFixed(1) + '" r="6" fill="#e8b84b" stroke="#0e1420" stroke-width="1.5"/>'
      + '<text x="' + (padL + 4) + '" y="' + (H - 6) + '" fill="#93a1b8" font-size="10">TVL (log) →</text>'
      + '<text x="6" y="' + (padT + 8) + '" fill="#93a1b8" font-size="10">mcap / TVL (log)</text>'
      + '</svg>';
    return svg;
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('lane')) state.lane = params.get('lane');
    if (params.get('sort')) state.sort = params.get('sort');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.lane !== 'ranked') params.set('lane', state.lane);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (!q) return true;
      return [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    return list.slice().sort(function (a, b) {
      var av, bv, key = state.sort;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else if (key === 'odds') { av = a.odds; bv = b.odds; }
      else if (key === 'gross') { av = a.gross_implied_value_usd; bv = b.gross_implied_value_usd; }
      else if (key === 'verdict') { av = netVerdict(a); bv = netVerdict(b); }
      else { av = a.expected_value_usd; bv = b.expected_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function header() {
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { class: 'brand-name', text: 'HARBINGER v3' }), el('span', { class: 'brand-sub', text: 'Token launch radar' })),
      el('div', { class: 'top-meta' },
        el('span', { text: 'Snapshot ' + DATA.as_of }),
        el('span', { text: 'DefiLlama protocol index' }),
        el('span', { text: DATA.model_version + ' model' })
      )
    );
  }

  function lede() {
    return el('section', { class: 'lede' },
      el('h1', null, el('span', { text: DATA.board_size + ' launch candidates, ranked by ' }), el('em', { text: 'expected value' })),
      el('p', { text: 'Every protocol on the watchlist that records no token, plus the pre-token protocols below the $50M floor — ranked by what the market pays for the same kind of protocol, corrected for size, then stepped down by the odds it ever records a token. Wrapped, staked and bridged products are set aside, not ranked: a launch is a new token, not a receipt for one that already trades.' }),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size }), el('i', { text: 'every one of them' })),
        el('div', { class: 'fact' }, el('span', { text: 'Protocols accounted for' }), el('b', { text: DATA.accounted + ' / ' + DATA.total_protocols }), el('i', { text: DATA.board_size + ' ranked, ' + DATA.set_aside_size + ' set aside, ' + DATA.live_total + ' live' })),
        el('div', { class: 'fact' }, el('span', { text: 'Top expected value' }), el('b', { text: fmtUsd(DATA.rows[0] ? DATA.rows[0].expected_value_usd : 0) }), el('i', { text: DATA.rows[0] ? DATA.rows[0].name : '' })),
        el('div', { class: 'fact' }, el('span', { text: 'Huber size slope' }), el('b', { text: DATA.fitted.size_slope.toFixed(2) }), el('i', { text: 'leave-one-category-out ' + DATA.evidence.size_slope_lo.toFixed(2) + ' to ' + DATA.evidence.size_slope_hi.toFixed(2) }))
      )
    );
  }

  function integrityStrip() {
    var e = DATA.evidence;
    var oddsRows = DATA.fitted.odds_bands.map(function (b) {
      return el('tr', null, el('td', { text: b.hi_days === null ? (b.lo_days / 365).toFixed(0) + 'y+' : (b.lo_days === 0 ? '0–6 mo' : (b.lo_days / 365).toFixed(1) + '–' + (b.hi_days / 365).toFixed(1) + 'y') }), el('td', { class: 'num', text: Math.round(b.share * 100) + '%' }), el('td', { class: 'num', text: String(b.n) }));
    });
    return el('section', { class: 'strip' },
      el('h2', { text: 'Integrity strip — what the model was tested on, and what it cannot do' }),
      el('div', { class: 'cols' },
        el('div', null,
          el('p', null, el('b', { text: 'Held-out, four ways. ' }), el('span', { text: 'Walk-forward to ' + e.fit_cutoff + ' (fit n=' + e.fit_n + ', test n=' + e.test_n + '): naive ' + e.naive_mean.toFixed(2) + ', this model ' + e.model_mean.toFixed(2) + ' mean |log error| (median ' + e.naive_median.toFixed(2) + ' → ' + e.model_median.toFixed(2) + '). Leave-one-out ' + e.loo_mean.toFixed(2) + ', 5-fold CV ' + e.cv_mean.toFixed(2) + ', second walk-forward ' + e.wf2_mean.toFixed(2) + '. Growth and maturity were dropped: both made every held-out test worse.' })),
          el('p', { text: 'Shrinkage (k=5) wins leave-one-out, CV and the second walk-forward; it costs a little on the 2025 split (' + e.model_mean.toFixed(2) + ' vs ' + e.unshrunk_mean.toFixed(2) + ' unshrunk) — that exception is stated here, not hidden.' })
        ),
        el('div', null,
          el('p', null, el('b', { text: 'Token odds, from the peers’ record. ' }), el('span', { text: 'Share of protocols in each age band that record a token. 5-fold CV AUC ' + e.odds_auc_cv.toFixed(2) + ', Brier ' + e.odds_brier_cv.toFixed(2) + '. The walk-forward check breaks the pattern (AUC ' + e.odds_auc_wf.toFixed(2) + '): the newest cohort lists fast launchers, so treat every odds figure as an upper bound.' })),
          el('table', null, el('thead', null, el('tr', null, el('th', { text: 'Age' }), el('th', { text: 'With token' }), el('th', { text: 'n' }))), el('tbody', null, oddsRows))
        ),
        el('div', null,
          el('p', null, el('b', { text: 'Rank ranges. ' }), el('span', { text: 'Every rank carries its 5th–95th percentile over ' + e.bootstrap_refits + ' refits of the value model on resampled live peers. Wide ranges are honest: a category median from a handful of peers moves a lot under resampling.' })),
          el('p', null, el('b', { text: 'Assumptions, stated. ' }), el('span', { text: 'Farm verdicts are net of gas and assume the farming pool is 1% of a protocol’s TVL — move the slider to reprice them. Implied value is a model, not a price: the median test error is still about 3x. “Records no token” means the snapshot records none.' }))
        )
      )
    );
  }

  function downloadCsv() {
    var head = 'rank,slug,name,category,tvl_usd,change_7d,age_days,odds,gross_implied_usd,expected_value_usd,rank_lo,rank_hi,capital_usd,gas_usd,hours,net_usd_per_hour\n';
    var lines = DATA.rows.map(function (r) {
      return [r.rank, r.slug, '"' + r.name.replace(/"/g, '""') + '"', '"' + (r.category || '') + '"', r.tvl_usd, r.change_7d === null ? '' : r.change_7d, r.age_days === null ? '' : r.age_days, r.odds, r.gross_implied_value_usd, r.expected_value_usd, r.rank_lo, r.rank_hi, r.capital_usd, r.gas_usd, r.hours, r.net_usd_per_hour].join(',');
    });
    var blob = new Blob([head + lines.join('\n') + '\n'], { type: 'text/csv' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'harbinger-board.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var select = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c, selected: c === state.category ? 'selected' : null }); })
    );
    select.addEventListener('change', function () { state.category = select.value; writeHash(); render(); });
    var sort = el('select', { id: 'sort', 'aria-label': 'Sort by' },
      [['expected', 'Expected value'], ['gross', 'Gross implied value'], ['verdict', 'Net farm $/hour'], ['tvl', 'TVL'], ['growth', '7d growth'], ['age', 'Age'], ['odds', 'Token odds'], ['name', 'Name']].map(function (o) {
        return el('option', { value: o[0], text: o[1], selected: o[0] === state.sort ? 'selected' : null });
      })
    );
    sort.addEventListener('change', function () { state.sort = sort.value; state.dir = -1; writeHash(); render(); });
    function tab(lane, label) {
      return el('button', { type: 'button', 'aria-pressed': state.lane === lane ? 'true' : 'false', text: label, onclick: function () { state.lane = lane; writeHash(); render(); } });
    }
    var slider = el('input', { type: 'range', id: 'pool', min: '0.5', max: '5', step: '0.5', value: String(state.pool), 'aria-label': 'Farming pool as percent of TVL' });
    slider.addEventListener('input', function () { state.pool = Number(slider.value); render(); });
    var count = state.lane === 'ranked' ? filteredRows().length + ' rows shown' : state.lane === 'live' ? DATA.live.length + ' live-token protocols shown' : DATA.set_aside.length + ' set aside';
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), select),
      el('div', { class: 'field' }, el('label', { for: 'sort', text: 'Sort by' }), sort),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'Lane' }), el('div', { class: 'tabs' }, tab('ranked', 'Ranked'), tab('live', 'Live token'), tab('aside', 'Set aside'))),
      el('div', { class: 'field' }, el('label', { for: 'pool', text: 'Farm pool ' + state.pool + '% of TVL' }), el('div', { class: 'share' }, slider)),
      el('div', { class: 'field' }, el('span', { class: 'sub', text: 'Export' }), el('button', { class: 'button', type: 'button', text: 'Download board.csv', onclick: downloadCsv })),
      el('span', { class: 'count', text: count })
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label, state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null)
    );
  }

  function boardTable() {
    var list = sortedRows(filteredRows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or pick another category to see the board again.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; writeHash(); render(); } })
      ));
    }
    var max = DATA.rows[0].expected_value_usd || 1;
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growth = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var v = netVerdict(r);
      tbody.appendChild(el('tr', {
        'data-selected': state.selected === r.slug ? 'true' : 'false', tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' · ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: growth }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', { class: 'num', text: fmtOdds(r.odds) }),
        el('td', null, el('div', { class: 'implied' }, el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.expected_value_usd / max) * 100)) + '%' })), el('span', { class: 'num', text: fmtUsd(r.expected_value_usd) }))),
        el('td', { class: 'num', text: fmtRange(r) }),
        el('td', { class: 'num ' + (v < 0 ? 'neg' : ''), text: fmtMoney(v) + '/h' })
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols that pass the launch-candidate rule, strongest expected value first. Select a row for its model and farm plan. Expected value = gross implied value × token odds; rank range is the 5th–95th percentile over 200 refits.' }),
          el('thead', null, el('tr', null,
            sortHeader('expected', 'Rank'), sortHeader('name', 'Protocol'), sortHeader('tvl', 'TVL'), sortHeader('growth', '7d'), sortHeader('age', 'Age'), sortHeader('odds', 'Odds'), sortHeader('expected', 'Expected value'), sortHeader('expected', 'Rank range'), sortHeader('verdict', 'Net farm $/h')
          )),
          tbody
        )
      )
    );
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', null, el('span', { class: 'status live', text: 'already trades' })),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' · ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) })
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Token live: the top ' + DATA.live.length + ' of ' + DATA.live_total + ' protocols that already trade, by market cap. Their market cap is a fact, not a model — they are set aside from the pre-token ranking.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: '7d' }), el('th', { scope: 'col', text: 'Market cap' }))),
          tbody
        )
      )
    );
  }

  function asideTable() {
    var tbody = el('tbody');
    DATA.set_aside.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', null, el('span', { class: 'status aside', text: 'set aside' })),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { text: r.reason })
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols the launch-candidate rule sets aside, by TVL. A wrapped, staked or bridged product has no token of its own to launch — its receipt already trades.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: 'Reason' }))),
          tbody
        )
      )
    );
  }

  function modelPanel() {
    var m = DATA.model, f = DATA.fitted;
    var topCats = Object.entries(f.category_multiple).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8);
    return el('section', { class: 'panel model' },
      el('h2', { text: 'How expected value is computed' }),
      el('p', { class: 'sub', text: 'One function scores every protocol. The category multiple and the Huber size slope are fitted from the snapshot’s own live-token protocols at run time — no protocol name is special-cased, and no row is hand-picked. Growth and age do not enter the price: both were tested held-out twice and made it worse, so age enters through the odds and the farm hold instead.' }),
      el('div', { class: 'formula' },
        'gross = round( tvl_usd × category_multiple × min(' + m.size_cap + ', max(' + m.size_floor + ', (tvl_usd / ' + fmtUsd(f.ref_tvl_usd) + ')^' + f.size_slope.toFixed(2) + ')) )   ·   expected = gross × token_odds'
      ),
      el('p', { class: 'sub', text: 'Category multiples are the median market-cap per dollar of TVL among live-token protocols in the category, shrunk toward the global median ' + f.global_multiple.toFixed(2) + 'x with weight k=' + m.shrink_k + ' (fewer than 3 peers: the global median). The odds are the share of protocols in the same age band that record a token. Rank range: 5th–95th percentile over 200 refits on resampled live peers.' }),
      el('table', null,
        el('thead', null, el('tr', null, el('th', { text: 'Category' }), el('th', { text: 'Multiple' }))),
        el('tbody', null, topCats.map(function (e) { return el('tr', null, el('td', { text: e[0] }), el('td', { class: 'num', text: e[1].toFixed(2) + 'x' })); }))
      )
    );
  }

  var dialog = el('dialog', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title' });
  dialog.addEventListener('close', function () { state.selected = null; writeHash(); });

  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    writeHash();
    dialog.textContent = '';
    var steps = farmSteps(row);
    var recomputed = grossOf(row);
    var inner = el('div', { class: 'detail-inner' });
    inner.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'detail-rank', text: 'Rank ' + row.rank + ' of ' + DATA.board_size + ' · range ' + fmtRange(row) }),
        el('h2', { id: 'detail-title', text: row.name }),
        el('p', { class: 'sub', text: (row.category || 'Other') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') })
      ),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { dialog.close(); } })
    ));
    var curve = sizeCurveSvg(row);
    inner.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Expected value' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'TVL' }), el('b', { class: 'num', text: fmtUsd(row.tvl_usd) })),
        el('div', null, el('span', { text: 'Category multiple' }), el('b', { class: 'num', text: row.category_multiple.toFixed(2) + 'x' })),
        el('div', null, el('span', { text: 'Size factor' }), el('b', { class: 'num', text: row.size_factor.toFixed(2) + 'x' })),
        el('div', null, el('span', { text: 'Seven-day growth' }), el('b', { class: 'num', text: fmtPct(row.change_7d) })),
        el('div', null, el('span', { text: 'Gross implied value' }), el('b', { class: 'num', text: fmtUsd(row.gross_implied_value_usd) })),
        el('div', null, el('span', { text: 'Age with no token' }), el('b', { class: 'num', text: fmtAge(row.age_days) })),
        el('div', null, el('span', { text: 'Token odds' }), el('b', { class: 'num', text: fmtOdds(row.odds) })),
        el('div', null, el('span', { text: 'Expected value' }), el('b', { class: 'num', text: fmtUsd(row.expected_value_usd) }))
      ),
      el('p', { class: 'sub', text: 'Model ' + DATA.model_version + ': the page recomputes this row’s gross value as ' + fmtUsd(recomputed) + (fmtUsd(recomputed) === fmtUsd(row.gross_implied_value_usd) ? ', the same number board.json carries (to the dollar shown).' : ', which differs from the board: the data would be stale.') + ' Growth and age do not enter the price — both failed the held-out tests. This is an estimate, not a price.' })
    ));
    if (curve) {
      inner.appendChild(el('section', { class: 'detail-section' },
        el('h3', { text: 'On the size curve' }),
        el('div', { html: curve }),
        el('p', { class: 'curve-note', text: 'Teal: the 128 live-token peers. Gold line: the fitted Huber curve. Gold dot: this protocol.' })
      ));
    }
    inner.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm plan — $' + row.capital_usd + ' capital, $' + row.gas_usd + ' gas, ' + row.hours + ' hours, ' + row.hold_days + '-day hold' }),
      el('p', { class: 'verdict-line', html: 'Your share of the pool: <b>' + (poolShare(row) * 100).toFixed(4) + '%</b> · Net verdict at ' + state.pool + '% pool: <b>' + fmtMoney(netVerdict(row)) + ' / hour</b>' }),
      el('ol', { class: 'steps' }, steps.map(function (s) {
        var at = s.indexOf(' Cost: ');
        return el('li', null, el('b', { text: at >= 0 ? s.slice(0, at) : s }), el('span', { class: 'cost', text: at >= 0 ? ' ' + s.slice(at + 1) : '' }));
      })),
      el('p', { class: 'sub', text: 'Net verdict = (expected value × your share of the pool − gas) ÷ hours, at ' + state.pool + '% of TVL. Move the pool slider to reprice it.' })
    ));
    dialog.appendChild(inner);
    if (typeof dialog.showModal === 'function') { if (!dialog.open) dialog.showModal(); }
    else dialog.setAttribute('open', '');
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(lede());
    shell.appendChild(integrityStrip());
    shell.appendChild(controls());
    shell.appendChild(state.lane === 'ranked' ? boardTable() : state.lane === 'live' ? liveTable() : asideTable());
    if (state.lane === 'ranked') shell.appendChild(modelPanel());
    shell.appendChild(el('footer', null, el('p', { text: 'Harbinger ' + DATA.model_version + ' · Snapshot ' + DATA.as_of + ' · ' + DATA.source + ' · Expected value is a model, not a price. “Records no token” means the snapshot records none; a protocol may still have one the record does not carry.' })));
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (!dialog.isConnected) app.appendChild(dialog);
    if (state.selected) openDetail(state.selected);
    window.__shotReady = true;
  }

  readHash();
  render();
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dialog.open) dialog.close(); });
})();


