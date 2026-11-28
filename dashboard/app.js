'use strict';
/* Token Launch Radar — the page. Everything renders from window.RADAR, the dataset main.ts
   generates from the sealed snapshot: the board and its farm plans, the live peer set the
   model's multiples come from, and the protocols set aside as products of existing tokens.
   No fetch, no framework, no network: the data script beside this page is the only input. */

const D = window.RADAR;
const view = document.getElementById('view');

/* ---------- small helpers ---------- */

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function money(n) {
  if (n === null || n === undefined) return '—';
  const a = Math.abs(n);
  if (a >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (a >= 1e7) return `$${(n / 1e6).toFixed(1)}M`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (a >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
}

function pct(n) {
  if (n === null || n === undefined) return '<span class="flat">—</span>';
  const cls = n > 0.05 ? 'up' : n < -0.05 ? 'down' : 'flat';
  return `<span class="${cls}">${n > 0 ? '+' : ''}${n.toFixed(1)}%</span>`;
}

function ageText(days) {
  if (days === null || days === undefined) return '—';
  if (days < 365) return `${days}d`;
  return `${(days / 365.25).toFixed(1)}y`;
}

function chainsText(chains, max = 3) {
  if (!chains || chains.length === 0) return '—';
  const head = chains.slice(0, max).join(', ');
  return chains.length > max ? `${head} +${chains.length - max}` : head;
}

function tags(row) {
  let t = '';
  if (row.watchlist) t += '<span class="tag watch">Watchlist</span>';
  if (row.age_days !== null && row.age_days < 90) t += '<span class="tag new">New</span>';
  return t;
}

const bySlug = new Map(D.rows.map((r) => [r.slug, r]));

/* ---------- masthead, chips, tabs, footer ---------- */

function renderChrome(route) {
  document.getElementById('mast-meta').innerHTML =
    `<div class="big">Snapshot ${esc(D.as_of)}</div><div>${D.stats.protocols} protocols · floor ${money(D.floor_usd)}</div>`;
  let chips = document.getElementById('chips');
  if (!chips) {
    chips = document.createElement('div');
    chips.className = 'chips';
    chips.id = 'chips';
    document.querySelector('.masthead').insertBefore(chips, document.getElementById('tabs'));
  }
  chips.innerHTML = [
    `<span class="chip hot"><b>${D.stats.board}</b>launch candidates ranked</span>`,
    `<span class="chip watch"><b>${D.stats.watchlist_covered}/${D.stats.watchlist}</b>watchlist covered</span>`,
    `<span class="chip"><b>${D.stats.live}</b>already trade a token</span>`,
    `<span class="chip"><b>${D.stats.aside}</b>set aside as token products</span>`,
    `<span class="chip"><b>${money(D.rows.reduce((s, r) => s + r.implied_value_usd, 0))}</b>total implied value</span>`,
  ].join('');
  const tabs = [
    ['board', 'The board'],
    ['watchlist', 'Watchlist'],
    ['live', 'Live peers'],
    ['aside', 'Set aside'],
    ['model', 'The model'],
  ];
  document.getElementById('tabs').innerHTML = tabs
    .map(([key, label]) => `<a href="#/${key}" ${route === key ? 'aria-current="page"' : ''}>${label}</a>`)
    .join('');
  document.getElementById('foot').innerHTML =
    `<div class="src">Data: ${esc(D.source)}. The board is this radar's own model output (model ${esc(D.model_version)}): ` +
    `an implied value is what a launch would be worth if the protocol's record stayed as it is, not a prediction that a token will be issued. ` +
    `A protocol is listed as pre-token when DefiLlama's record carries no token for it — records no token, which is not proof it has none.</div>`;
}

/* ---------- the board ---------- */

const SORTS = {
  rank: { label: 'Rank', get: (r) => r.rank, dir: 1 },
  implied: { label: 'Implied value', get: (r) => r.implied_value_usd, dir: -1 },
  tvl: { label: 'TVL', get: (r) => r.tvl_usd, dir: -1 },
  change: { label: '7d change', get: (r) => (r.change_7d === null ? -Infinity : r.change_7d), dir: -1 },
  age: { label: 'Age', get: (r) => (r.age_days === null ? -1 : r.age_days), dir: -1 },
  multiple: { label: 'Peer multiple', get: (r) => r.peer_multiple, dir: -1 },
};

function boardRowHtml(r) {
  return (
    `<tr class="rowlink" data-slug="${esc(r.slug)}">` +
    `<td class="rank">${r.rank}</td>` +
    `<td><span class="pname">${esc(r.name)}</span>${tags(r)}<br><span class="pslug">${esc(r.slug)}</span></td>` +
    `<td class="cat">${esc(r.category ?? '—')}</td>` +
    `<td class="chains">${esc(chainsText(r.chains))}</td>` +
    `<td class="num">${money(r.tvl_usd)}</td>` +
    `<td class="num">${pct(r.change_7d)}</td>` +
    `<td class="num">${ageText(r.age_days)}</td>` +
    `<td class="num">${r.peer_multiple.toFixed(2)}×</td>` +
    `<td class="value">${money(r.implied_value_usd)}</td></tr>`
  );
}

function boardTable(rows, sortKey) {
  const arrow = (k) => (sortKey === k ? ' ▾' : '');
  return (
    `<table><thead><tr>` +
    `<th class="sortable" data-sort="rank">#${arrow('rank')}</th><th>Protocol</th><th>Category</th><th>Chains</th>` +
    `<th class="num sortable" data-sort="tvl">TVL${arrow('tvl')}</th>` +
    `<th class="num sortable" data-sort="change">7d${arrow('change')}</th>` +
    `<th class="num sortable" data-sort="age">Age${arrow('age')}</th>` +
    `<th class="num sortable" data-sort="multiple">Peer ×${arrow('multiple')}</th>` +
    `<th class="num sortable" data-sort="implied">Implied value${arrow('implied')}</th>` +
    `</tr></thead><tbody>${rows.map(boardRowHtml).join('')}</tbody></table>`
  );
}

function renderBoard(params, watchOnly) {
  const cats = [...new Set(D.rows.map((r) => r.category).filter(Boolean))].sort();
  const chainSet = [...new Set(D.rows.flatMap((r) => r.chains))].sort();
  const q = (params.get('q') ?? '').toLowerCase();
  const cat = params.get('cat') ?? '';
  const chain = params.get('chain') ?? '';
  const watch = watchOnly || params.get('watch') === '1';
  const sortKey = SORTS[params.get('sort')] ? params.get('sort') : 'rank';

  let rows = D.rows.filter(
    (r) =>
      (!watch || r.watchlist) &&
      (cat === '' || r.category === cat) &&
      (chain === '' || r.chains.includes(chain)) &&
      (q === '' || r.name.toLowerCase().includes(q) || r.slug.includes(q)),
  );
  const spec = SORTS[sortKey];
  rows = [...rows].sort((a, b) => (spec.get(a) - spec.get(b)) * spec.dir || a.rank - b.rank);

  const base = watchOnly ? '#/watchlist' : '#/board';
  view.innerHTML =
    (watchOnly
      ? `<div class="panel"><h2>The watchlist — the floor, never the ceiling</h2>` +
        `<p>Every protocol the house's rule kept: at least ${money(D.floor_usd)} of TVL, no token recorded, and not a wrapped, staked or bridged product of one that trades. ` +
        `All <b>${D.stats.watchlist_covered} of ${D.stats.watchlist}</b> are on the board; the board's other ${D.stats.board - D.stats.watchlist} rows are earlier finds below the floor. ` +
        `A watchlist place is a starting line, not a ranking — the model still prices each one on its own figures.</p></div>`
      : '') +
    `<div class="controls">` +
    `<div class="field"><label for="f-q">Search</label><input type="search" id="f-q" placeholder="Name or slug" value="${esc(params.get('q') ?? '')}"></div>` +
    `<div class="field"><label for="f-cat">Category</label><select id="f-cat"><option value="">All categories</option>${cats.map((c) => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>` +
    `<div class="field"><label for="f-chain">Chain</label><select id="f-chain"><option value="">All chains</option>${chainSet.map((c) => `<option ${c === chain ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>` +
    (watchOnly
      ? ''
      : `<div class="field check"><input type="checkbox" id="f-watch" ${watch ? 'checked' : ''}><label for="f-watch">Watchlist only</label></div>`) +
    `<div class="field"><label for="f-sort">Sort</label><select id="f-sort">${Object.entries(SORTS).map(([k, s]) => `<option value="${k}" ${k === sortKey ? 'selected' : ''}>${s.label}</option>`).join('')}</select></div>` +
    `<span class="count-note">${rows.length} of ${D.rows.length} rows</span></div>` +
    (rows.length > 0 ? boardTable(rows, sortKey) : '<div class="panel empty">No protocol matches that filter. Loosen it — the radar holds more.</div>');

  const rebuild = () => {
    const p = new URLSearchParams();
    const nq = document.getElementById('f-q').value.trim();
    const ncat = document.getElementById('f-cat').value;
    const nchain = document.getElementById('f-chain').value;
    const nsort = document.getElementById('f-sort').value;
    const nwatch = watchOnly ? true : document.getElementById('f-watch').checked;
    if (nq) p.set('q', nq);
    if (ncat) p.set('cat', ncat);
    if (nchain) p.set('chain', nchain);
    if (nwatch && !watchOnly) p.set('watch', '1');
    if (nsort !== 'rank') p.set('sort', nsort);
    location.hash = base + (p.toString() ? `?${p}` : '');
  };
  document.getElementById('f-q').addEventListener('input', rebuild);
  document.getElementById('f-cat').addEventListener('change', rebuild);
  document.getElementById('f-chain').addEventListener('change', rebuild);
  document.getElementById('f-sort').addEventListener('change', rebuild);
  if (!watchOnly) document.getElementById('f-watch').addEventListener('change', rebuild);
  wireRows();
}

function wireRows() {
  view.querySelectorAll('tr.rowlink').forEach((tr) => {
    tr.addEventListener('click', () => {
      location.hash = `#/protocol/${tr.getAttribute('data-slug')}`;
    });
  });
  view.querySelectorAll('th.sortable').forEach((th) => {
    th.addEventListener('click', () => {
      const [path, qs] = location.hash.slice(1).split('?');
      const p = new URLSearchParams(qs ?? '');
      p.set('sort', th.getAttribute('data-sort'));
      location.hash = `${path}?${p}`;
    });
  });
}

/* ---------- detail view ---------- */

function renderDetail(slug) {
  const r = bySlug.get(slug);
  if (!r) {
    view.innerHTML = '<div class="panel empty">That protocol is not on the board.</div>';
    return;
  }
  const base = r.tvl_usd * r.peer_multiple;
  const stat = (k, v) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div></div>`;
  view.innerHTML =
    `<a class="backlink" href="#/board">← Back to the board</a>` +
    `<div class="panel"><div class="detail-head"><div>` +
    `<h2>${esc(r.name)}${tags(r)}</h2>` +
    `<div class="sub">${esc(r.slug)} · ${esc(r.category ?? 'No category recorded')} · rank #${r.rank} of ${D.rows.length}</div></div>` +
    `<div class="implied-big"><div class="amt">${money(r.implied_value_usd)}</div><div class="lbl">Implied value</div></div></div>` +
    `<div class="statgrid">` +
    stat('TVL', money(r.tvl_usd)) +
    stat('7d change', pct(r.change_7d)) +
    stat('Listed', r.listed_at ? `${esc(r.listed_at)} <small>(${ageText(r.age_days)})</small>` : 'Not recorded') +
    stat('Chains', `${r.chains.length}`) +
    stat('Watchlist', r.watchlist ? 'Yes — house floor' : 'No — early find') +
    stat('Peer multiple', `${r.peer_multiple.toFixed(2)}× <small>(${r.peer_count} peers)</small>`) +
    `</div>` +
    `<p>Chains: ${r.chains.length ? esc(r.chains.join(', ')) : 'none recorded'}.</p>` +
    `<h3>How the model prices ${esc(r.name)}</h3>` +
    `<table class="breakdown"><tbody>` +
    `<tr><td></td><td>TVL in the snapshot</td><td class="num">${money(r.tvl_usd)}</td></tr>` +
    `<tr><td class="op">×</td><td>Peer multiple — median market cap / TVL of the ${r.peer_count} live ${esc(r.category ?? 'uncategorised')} protocols, shrunk toward the whole live set</td><td class="num">${r.peer_multiple.toFixed(3)}×</td></tr>` +
    `<tr><td class="op">=</td><td>Base value at peer prices</td><td class="num">${money(base)}</td></tr>` +
    `<tr><td class="op">×</td><td>Momentum — seven-day TVL change of ${r.change_7d === null ? 'not reported, counted as none' : `${r.change_7d.toFixed(1)}%`}, clamped and weighted at 0.30</td><td class="num">${r.momentum_multiplier.toFixed(3)}×</td></tr>` +
    `<tr><td class="op">×</td><td>Longevity — ${r.age_days === null ? 'listing day not recorded, counted as neutral' : `${r.age_days} days running with no token recorded`}</td><td class="num">${r.longevity_multiplier.toFixed(3)}×</td></tr>` +
    `<tr class="result"><td></td><td>Implied value</td><td class="num">${money(r.implied_value_usd)}</td></tr>` +
    `</tbody></table></div>` +
    `<div class="panel"><h3>The farm plan</h3>` +
    `<p>Generated from ${esc(r.name)}'s own record — its category sets the actions, its chains set the gas, its TVL sets the position size, its age sets the hold. Costs and times are part of each step.</p>` +
    `<ol class="plan">${r.farm_steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>`;
}

/* ---------- live peers ---------- */

function renderLive() {
  view.innerHTML =
    `<div class="panel"><h2>Live peers — the protocols that already trade</h2>` +
    `<p><b>${D.stats.live}</b> protocols in the snapshot record a token. They are never ranked: the market has priced them already. ` +
    `They matter because the model's peer multiples are read off them — a category's multiple is the median market-cap/TVL of its live members, so the board's prices come from the snapshot's own market, not from a table typed by hand. ` +
    `The ${D.live.length} largest by market cap:</p></div>` +
    `<table><thead><tr><th>Protocol</th><th>Category</th><th class="num">Market cap</th><th class="num">TVL</th><th class="num">Mcap / TVL</th><th class="num">7d</th></tr></thead><tbody>` +
    D.live
      .map(
        (p) =>
          `<tr><td><span class="pname">${esc(p.name)}</span><br><span class="pslug">${esc(p.slug)}</span></td>` +
          `<td class="cat">${esc(p.category ?? '—')}</td><td class="num">${money(p.mcap_usd)}</td><td class="num">${money(p.tvl_usd)}</td>` +
          `<td class="num">${p.ratio === null ? '—' : `${p.ratio.toFixed(2)}×`}</td><td class="num">${pct(p.change_7d)}</td></tr>`,
      )
      .join('') +
    `</tbody></table>`;
}

/* ---------- set aside ---------- */

function renderAside() {
  view.innerHTML =
    `<div class="panel"><h2>Set aside — products of tokens that already trade</h2>` +
    `<p><b>${D.stats.aside}</b> protocols record no token of their own but are not launches a farmer can farm: bridges and staking products of assets that already trade, versioned pools of other protocols, and exchanges' own products. ` +
    `Their value is the underlying asset's value, which already has a price. The radar names each one and its reason rather than quietly dropping it — the same product-form tests the house's watchlist rule states, applied at every TVL.</p></div>` +
    `<table><thead><tr><th>Protocol</th><th>Category</th><th class="num">TVL</th><th>Why it is set aside</th></tr></thead><tbody>` +
    D.aside
      .map(
        (p) =>
          `<tr><td><span class="pname">${esc(p.name)}</span><br><span class="pslug">${esc(p.slug)}</span></td>` +
          `<td class="cat">${esc(p.category ?? '—')}</td><td class="num">${money(p.tvl_usd)}</td><td>${esc(p.reason)}</td></tr>`,
      )
      .join('') +
    `</tbody></table>`;
}

/* ---------- the model ---------- */

function sandboxRows(momW, span, k) {
  const mult = new Map();
  for (const m of D.multiples) {
    if (m.median_ratio === null) continue;
    const shrunk = (m.peers * m.median_ratio + k * D.global_median) / (m.peers + k);
    mult.set(m.category, Math.min(3, Math.max(0.03, shrunk)));
  }
  const globalMult = Math.min(3, Math.max(0.03, D.global_median));
  return D.rows
    .map((r) => {
      const m = mult.get(r.category ?? '') ?? globalMult;
      const mom = 1 + (Math.min(60, Math.max(-40, r.change_7d ?? 0)) / 100) * momW;
      const lon = r.age_days === null ? 1 : 0.8 + (Math.min(r.age_days, 1460) / 1460) * span;
      return { name: r.name, slug: r.slug, rank: r.rank, implied: Math.max(1, Math.round(r.tvl_usd * m * mom * lon)) };
    })
    .sort((a, b) => b.implied - a.implied)
    .slice(0, 15);
}

function renderModel() {
  const top = D.rows[0];
  view.innerHTML =
    `<div class="panel"><h2>The value model</h2>` +
    `<div class="formula">implied = TVL <span class="f">×</span> peer multiple <span class="f">×</span> momentum <span class="f">×</span> longevity</div>` +
    `<p><b>Peer multiple.</b> For each category, the median market-cap/TVL of its live protocols — the ones that already trade — shrunk toward the live set's overall median (${D.global_median.toFixed(3)}×) by peer count, and clamped to 0.03–3.00×. Each peer's ratio is first winsorized at the live set's 90th percentile (${D.ratio_cap.toFixed(2)}×): the top decile of ratios belongs to protocols whose recorded TVL is a sliver of their token's value, and one such peer must not set a whole category's price. A category priced by forty peers is believed; one priced by a single peer is pulled most of the way to the market's middle. No multiple is typed by hand: re-run the program on a new snapshot and every multiple moves with the market.</p>` +
    `<p><b>Momentum.</b> The seven-day TVL change, clamped to −40%…+60% and weighted at 0.30, so a hot week lifts a price by at most 18% and a bad one cuts it by at most 12%. Unreported changes count as none.</p>` +
    `<p><b>Longevity.</b> Days from the protocol's listing day to the snapshot date: a new listing is discounted to 0.80×, a four-year survivor rises to 1.15×. Running at size for years with no token recorded is evidence of a product; last month's listing has none yet. An unrecorded listing day counts as neutral.</p>` +
    `<p><b>Worked example.</b> ${esc(top.name)}: TVL ${money(top.tvl_usd)} × peer multiple ${top.peer_multiple.toFixed(3)} × momentum ${top.momentum_multiplier.toFixed(3)} × longevity ${top.longevity_multiplier.toFixed(3)} = <b>${money(top.implied_value_usd)}</b>. Open its page from the board for the full breakdown.</p>` +
    `<p><b>What the model refuses to do.</b> It never ranks a protocol that records a token, never ranks a product of one (see Set aside), and never special-cases a name: the same four operations price every row, which is what makes the board a radar rather than a list of favourites.</p></div>` +
    `<div class="panel"><h3>Try the model</h3><p>Move the weights and watch the top of the board re-rank. The shipped board uses momentum 0.30, longevity span 0.35, shrink 6 peers.</p>` +
    `<div class="sliders">` +
    `<div class="slider"><label>Momentum weight <output id="o-mom">0.30</output></label><input type="range" id="s-mom" min="0" max="0.6" step="0.05" value="0.3"></div>` +
    `<div class="slider"><label>Longevity span <output id="o-lon">0.35</output></label><input type="range" id="s-lon" min="0" max="0.7" step="0.05" value="0.35"></div>` +
    `<div class="slider"><label>Shrink toward median (peers) <output id="o-k">6</output></label><input type="range" id="s-k" min="0" max="20" step="1" value="6"></div>` +
    `</div><div id="sandbox"></div></div>` +
    `<div class="panel"><h3>Peer multiples by category</h3>` +
    `<table><thead><tr><th>Category</th><th class="num">Live peers</th><th class="num">Median mcap/TVL</th><th class="num">Multiple used</th></tr></thead><tbody>` +
    D.multiples
      .map(
        (m) =>
          `<tr><td class="cat">${esc(m.category === '' ? 'No category recorded' : m.category)}</td><td class="num">${m.peers}</td>` +
          `<td class="num">${m.median_ratio === null ? '—' : `${m.median_ratio.toFixed(3)}×`}</td><td class="num">${m.multiple.toFixed(3)}×</td></tr>`,
      )
      .join('') +
    `</tbody></table></div>`;

  const draw = () => {
    const momW = parseFloat(document.getElementById('s-mom').value);
    const span = parseFloat(document.getElementById('s-lon').value);
    const k = parseInt(document.getElementById('s-k').value, 10);
    document.getElementById('o-mom').textContent = momW.toFixed(2);
    document.getElementById('o-lon').textContent = span.toFixed(2);
    document.getElementById('o-k').textContent = String(k);
    document.getElementById('sandbox').innerHTML =
      `<table><thead><tr><th>#</th><th>Protocol</th><th class="num">Implied under your weights</th><th class="num">Shipped rank</th></tr></thead><tbody>` +
      sandboxRows(momW, span, k)
        .map((r, i) => `<tr><td class="rank">${i + 1}</td><td><span class="pname">${esc(r.name)}</span></td><td class="value">${money(r.implied)}</td><td class="num">${r.rank}</td></tr>`)
        .join('') +
      `</tbody></table>`;
  };
  ['s-mom', 's-lon', 's-k'].forEach((id) => document.getElementById(id).addEventListener('input', draw));
  draw();
}

/* ---------- router ---------- */

function route() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [path, qs] = hash.split('?');
  const params = new URLSearchParams(qs ?? '');
  const parts = path.split('/').filter(Boolean);
  let name = 'board';
  if (parts[0] === 'protocol' && parts[1]) {
    name = 'detail';
    renderChrome('board');
    renderDetail(decodeURIComponent(parts[1]));
  } else if (parts[0] === 'watchlist') {
    name = 'watchlist';
    renderChrome('watchlist');
    renderBoard(params, true);
  } else if (parts[0] === 'live') {
    name = 'live';
    renderChrome('live');
    renderLive();
  } else if (parts[0] === 'aside') {
    name = 'aside';
    renderChrome('aside');
    renderAside();
  } else if (parts[0] === 'model') {
    name = 'model';
    renderChrome('model');
    renderModel();
  } else {
    renderChrome('board');
    renderBoard(params, false);
  }
  view.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

if (!D) {
  view.innerHTML = '<div class="panel empty">No data: run main.ts first — it writes data.js beside this page.</div>';
} else {
  window.addEventListener('hashchange', route);
  route();
}
