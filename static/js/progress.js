/* DermaVisionAI progress tracker: scan-to-scan improvement, routine badges, facts. */
(function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const CHART = { width: 660, height: 230, left: 46, right: 16, top: 20, bottom: 30 };
  const LEVEL_LABELS = {
    acne: 'Acne',
    pimples: 'Pimples',
    white_heads: 'Whiteheads',
    black_heads: 'Blackheads',
    pores: 'Pores',
    visual_texture: 'Texture',
    skin_type: 'Oil balance',
  };
  const SKIN_FACTS = [
    'Your skin is your largest organ, and it renews itself roughly every 28 days.',
    'Sunscreen is the single most effective anti-ageing step you can add to a routine.',
    'Skin loses water overnight, which is why a barrier-friendly night moisturiser can help morning softness.',
    'Vitamin C serums fade when exposed to light and air — a dark, tightly closed bottle keeps them potent longer.',
    'The skin barrier loves balance: over-cleansing can strip oils and make skin feel both tight and oily.',
    'About a shot-glass of water every couple of hours supports skin hydration, but moisturiser is what seals it in.',
    'Sleep is skincare: skin repair and barrier recovery peak while you rest.',
    'A pea-sized amount of sunscreen is enough for your face and neck — most people apply far less.',
    'Niacinamide can support the barrier and visible tone, and it plays well with most routines.',
    'Exfoliating more often is not better; gentle, consistent exfoliation usually keeps the barrier calmer.',
    'Your skin’s needs change with weather, hormones and stress — a routine can evolve with them.',
    'Patch-testing a new product on your inner arm for a day is a simple way to lower surprise reactions.',
  ];

  function svgEl(name, attributes) {
    const node = document.createElementNS(NS, name);
    Object.entries(attributes || {}).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
  }

  function formatDate(value, withTime) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Saved reading';
    const options = { day: 'numeric', month: 'short', year: 'numeric' };
    if (withTime) {
      options.hour = '2-digit';
      options.minute = '2-digit';
    }
    return date.toLocaleString('en-IN', options);
  }

  function numericScore(scan) {
    const value = Number(scan && scan.score);
    return Number.isFinite(value) ? value : 0;
  }

  function signed(value) {
    if (value > 0) return `+${value}`;
    return String(value);
  }

  function setDeltaStat(id, value) {
    const element = document.getElementById(id);
    if (!element) return;
    if (value === null || value === undefined) {
      element.textContent = '—';
      element.classList.remove('is-up', 'is-down');
      return;
    }
    element.textContent = signed(value);
    element.classList.toggle('is-up', value > 0);
    element.classList.toggle('is-down', value < 0);
  }

  function scoreHeadline(score, previousScore) {
    if (score === null || score === undefined) {
      return ['Your progress will appear here.', 'Run your first face scan to start a private progress record.'];
    }
    let headline = 'A gentle baseline for your skin.';
    if (score >= 90) headline = 'Your skin is reading exceptionally clear.';
    else if (score >= 80) headline = 'A calm, clear reading today.';
    else if (score >= 65) headline = 'Steady progress — keep the ritual gentle.';
    else if (score >= 50) headline = 'Your skin is asking for a little patience.';
    else headline = 'A more soothing routine may help this week.';

    let summary = `Latest skin score ${score} out of 100.`;
    if (typeof previousScore === 'number') {
      const delta = score - previousScore;
      if (delta > 0) summary += ` That is ${delta} point${delta === 1 ? '' : 's'} above your previous scan.`;
      else if (delta < 0) summary += ` That is ${Math.abs(delta)} point${Math.abs(delta) === 1 ? '' : 's'} below your previous scan.`;
      else summary += ' That matches your previous scan exactly.';
    }
    return [headline, summary];
  }

  function describeScan(scan) {
    const parts = [];
    if (scan.skin_type) parts.push(scan.skin_type);
    if (scan.skin_texture) parts.push(`${scan.skin_texture} texture`);
    const detected = Object.entries(scan.findings || {})
      .filter(([, finding]) => finding && finding.detected)
      .map(([field]) => LEVEL_LABELS[field] || field);
    if (detected.length) parts.push(`Visible: ${detected.join(', ')}`);
    return parts.length ? parts.join(' · ') : 'Three-angle scan saved';
  }

  function renderLatest(data) {
    const scans = data.scans || [];
    const latest = data.latest || scans[0] || null;
    const stats = data.stats || {};
    const ring = document.getElementById('latestScoreRing');
    const scoreEl = document.getElementById('latestScore');
    const headlineEl = document.getElementById('latestHeadline');
    const summaryEl = document.getElementById('latestSummary');

    if (latest) {
      scoreEl.textContent = String(numericScore(latest));
      if (ring) ring.style.setProperty('--score', String(Math.max(0, Math.min(100, numericScore(latest)))));
    } else {
      scoreEl.textContent = '—';
      if (ring) ring.style.setProperty('--score', '0');
    }

    const latestDelta = latest && scans[1] ? numericScore(latest) - numericScore(scans[1]) : null;
    const oldest = scans.length > 1 ? scans[scans.length - 1] : null;
    const totalDelta = latest && oldest ? numericScore(latest) - numericScore(oldest) : null;
    setDeltaStat('statLatestDelta', latestDelta);
    setDeltaStat('statTotalDelta', totalDelta);

    const [headline, summary] = scoreHeadline(latest ? numericScore(latest) : null, scans[1] ? numericScore(scans[1]) : undefined);
    headlineEl.textContent = headline;
    summaryEl.textContent = latest
      ? `${summary} Scanned ${formatDate(latest.created_at, true)}.`
      : summary;

    document.getElementById('statBest').textContent = stats.best_score ?? '—';
    document.getElementById('statAverage').textContent = stats.average_score ?? '—';
    document.getElementById('statScans').textContent = String(stats.scan_count ?? scans.length);
    document.getElementById('statStreak').textContent = String(stats.streak_days ?? 0);
  }

  function renderChart(scans) {
    const svg = document.getElementById('scoreChart');
    const note = document.getElementById('scoreChartNote');
    if (!svg) return;
    svg.replaceChildren();

    const chronological = scans.slice().reverse();
    const points = chronological.map((scan, index) => {
      const previous = index > 0 ? chronological[index - 1] : null;
      const delta = previous ? numericScore(scan) - numericScore(previous) : 0;
      return { scan, delta, isBaseline: !previous };
    });

    const plotWidth = CHART.width - CHART.left - CHART.right;
    const plotHeight = CHART.height - CHART.top - CHART.bottom;
    const zeroY = CHART.top + plotHeight / 2;

    const defs = svgEl('defs');
    const gradient = svgEl('linearGradient', { id: 'improvementArea', x1: '0', y1: '0', x2: '0', y2: '1' });
    gradient.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#b89b70', 'stop-opacity': '0.24' }),
      svgEl('stop', { offset: '100%', 'stop-color': '#b89b70', 'stop-opacity': '0' })
    );
    defs.append(gradient);
    svg.append(defs);

    if (!points.length) {
      const empty = svgEl('text', {
        class: 'axis-label',
        x: CHART.width / 2,
        y: CHART.height / 2,
        'text-anchor': 'middle',
      });
      empty.textContent = 'Your improvement will chart here after your first two scans.';
      svg.append(empty);
      if (note) note.textContent = 'Run a face scan to begin your private improvement record.';
      return;
    }

    const maxAbs = Math.max(10, ...points.map((point) => Math.abs(point.delta)));
    const axisMax = Math.ceil(maxAbs / 5) * 5;
    const ticks = [axisMax, axisMax / 2, 0, -axisMax / 2, -axisMax];

    ticks.forEach((value) => {
      const y = zeroY - (value / axisMax) * (plotHeight / 2);
      svg.append(svgEl('line', {
        class: value === 0 ? 'grid-line zero-line' : 'grid-line',
        x1: CHART.left,
        y1: y,
        x2: CHART.width - CHART.right,
        y2: y,
      }));
      const label = svgEl('text', {
        class: 'axis-label',
        x: CHART.left - 8,
        y: y + 3,
        'text-anchor': 'end',
      });
      label.textContent = value === 0 ? '0' : signed(value);
      svg.append(label);
    });

    const step = points.length > 1 ? plotWidth / (points.length - 1) : 0;
    const coordinates = points.map((point, index) => {
      const x = points.length > 1 ? CHART.left + step * index : CHART.left + plotWidth / 2;
      const clamped = Math.max(-axisMax, Math.min(axisMax, point.delta));
      return {
        point,
        x,
        y: zeroY - (clamped / axisMax) * (plotHeight / 2),
      };
    });

    if (coordinates.length > 1) {
      const line = coordinates.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
      const area = [
        `M ${coordinates[0].x.toFixed(1)} ${zeroY.toFixed(1)}`,
        ...coordinates.map((point) => `L ${point.x.toFixed(1)} ${point.y.toFixed(1)}`),
        `L ${coordinates[coordinates.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)}`,
        'Z',
      ].join(' ');
      svg.append(svgEl('path', { d: area, fill: 'url(#improvementArea)' }));
      svg.append(svgEl('polyline', {
        points: line,
        fill: 'none',
        stroke: '#8e7047',
        'stroke-width': '2',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      }));
    }

    const maxLabels = window.innerWidth < 640 ? 4 : 7;
    const labelEvery = Math.max(1, Math.ceil(coordinates.length / maxLabels));
    coordinates.forEach((coordinate, index) => {
      const { point, x, y } = coordinate;
      const positive = point.delta > 0;
      const negative = point.delta < 0;
      const color = positive ? '#4f7a5a' : negative ? '#a8543f' : '#8e7047';
      svg.append(svgEl('circle', {
        cx: x,
        cy: y,
        r: index === coordinates.length - 1 ? 5 : 3.5,
        fill: index === coordinates.length - 1 ? color : '#fbf6ee',
        stroke: color,
        'stroke-width': '1.5',
      }));

      const showLabel = index % labelEvery === 0 || index === coordinates.length - 1;
      if (showLabel) {
        const valueLabel = svgEl('text', {
          class: 'axis-label value-label',
          x,
          y: point.delta >= 0 ? y - 8 : y + 14,
          'text-anchor': 'middle',
        });
        valueLabel.textContent = point.isBaseline ? 'start' : signed(point.delta);
        svg.append(valueLabel);

        const date = new Date(point.scan.created_at);
        const dateLabel = svgEl('text', {
          class: 'axis-label',
          x,
          y: CHART.height - 8,
          'text-anchor': 'middle',
        });
        dateLabel.textContent = Number.isNaN(date.getTime())
          ? `#${index + 1}`
          : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        svg.append(dateLabel);
      }
    });

    if (note) {
      if (points.length === 1) {
        note.textContent = 'This is your baseline scan. A second scan will start your improvement graph.';
      } else {
        const latestDelta = points[points.length - 1].delta;
        let comparison = `matched your previous scan at ${signed(latestDelta)} points`;
        if (latestDelta > 0) comparison = `improved by ${latestDelta} point${latestDelta === 1 ? '' : 's'} on your previous scan`;
        else if (latestDelta < 0) comparison = `is ${Math.abs(latestDelta)} point${Math.abs(latestDelta) === 1 ? '' : 's'} below your previous scan`;
        note.textContent =
          `Your latest scan ${comparison}. Each point plots the change from the scan before it — not the clarity score itself.`;
      }
    }
  }

  function renderHistory(history) {
    const container = document.getElementById('completionBars');
    if (!container) return;
    container.replaceChildren();
    const days = Array.isArray(history) ? history : [];
    if (!days.length) {
      const note = document.createElement('p');
      note.className = 'soft-note';
      note.textContent = 'Your seven-day routine history will appear here.';
      container.append(note);
      return;
    }
    const fragment = document.createDocumentFragment();
    days.forEach((day) => {
      const row = document.createElement('div');
      row.className = 'day-bars';
      row.title = day.overall
        ? `AM ${day.am.completed}/${day.am.total || 0} · PM ${day.pm.completed}/${day.pm.total || 0}`
        : 'No routine steps completed';
      const label = document.createElement('span');
      label.textContent = day.label || '';
      const track = document.createElement('div');
      track.className = 'bar-track';
      const fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = `${Math.max(0, Math.min(100, Number(day.overall) || 0))}%`;
      track.append(fill);
      const value = document.createElement('strong');
      value.textContent = `${Number(day.overall) || 0}%`;
      row.append(label, track, value);
      fragment.append(row);
    });
    container.append(fragment);
  }

  function renderBadges(badges) {
    const row = document.getElementById('badgeRow');
    const note = document.getElementById('badgeNote');
    const countLabel = document.getElementById('badgeCount');
    const banner = document.getElementById('enthusiastBanner');
    const title = document.getElementById('enthusiastTitle');
    if (!row) return;

    row.replaceChildren();
    const milestones = (badges && badges.milestones) || [];
    const fragment = document.createDocumentFragment();
    milestones.forEach((milestone) => {
      const item = document.createElement('div');
      item.className = `routine-badge${milestone.earned ? ' earned' : ''}`;

      const icon = document.createElement('span');
      icon.className = 'routine-badge-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = milestone.earned ? '\u2726' : '\u2606';

      const copy = document.createElement('div');
      copy.className = 'routine-badge-copy';
      const label = document.createElement('strong');
      label.textContent = milestone.label;
      const meta = document.createElement('span');
      meta.textContent = milestone.earned
        ? 'Earned'
        : `${milestone.days} consecutive days`;
      copy.append(label, meta);

      item.append(icon, copy);
      fragment.append(item);
    });
    row.append(fragment);

    const count = Number(badges && badges.count) || 0;
    const needed = Number(badges && badges.needed) || 4;
    if (countLabel) countLabel.textContent = `${count} / ${needed}`;
    if (note) {
      if (badges && badges.is_enthusiast) {
        note.textContent = `${count} badges earned. You are officially an Enthusiast of DermaVision AI — keep the ritual going.`;
      } else {
        const progress = Number(badges && badges.progress_days) || 0;
        const nextIn = Number(badges && badges.next_badge_in) || 7;
        note.textContent = progress
          ? `${progress} of 7 days toward your next badge — ${nextIn} more consistent day${nextIn === 1 ? '' : 's'} to go.`
          : 'No active streak yet. Complete at least 70% of your routine today to begin your next seven-day badge.';
      }
    }
    if (banner) banner.classList.toggle('hidden', !(badges && badges.is_enthusiast));
    if (title && badges && badges.title) title.textContent = badges.title;
  }

  function renderFacts() {
    const list = document.getElementById('factList');
    if (!list) return;
    list.replaceChildren();
    const start = new Date().getDate() % SKIN_FACTS.length;
    const picks = [0, 1, 2].map((offset) => SKIN_FACTS[(start + offset) % SKIN_FACTS.length]);
    const fragment = document.createDocumentFragment();
    picks.forEach((fact) => {
      const item = document.createElement('li');
      item.textContent = fact;
      fragment.append(item);
    });
    list.append(fragment);
  }

  function renderTimeline(scans) {
    const container = document.getElementById('scanTimeline');
    const empty = document.getElementById('timelineEmpty');
    const count = document.getElementById('timelineCount');
    if (!container) return;
    container.replaceChildren();

    if (count) count.textContent = `${scans.length} saved`;

    if (!scans.length) {
      if (empty) empty.classList.remove('hidden');
      container.classList.add('hidden');
      return;
    }
    if (empty) empty.classList.add('hidden');
    container.classList.remove('hidden');

    const fragment = document.createDocumentFragment();
    scans.slice(0, 12).forEach((scan, index) => {
      const item = document.createElement('article');
      item.className = 'timeline-item';

      const thumb = document.createElement('div');
      thumb.className = 'timeline-thumb';
      if (scan.thumbnail) {
        const image = document.createElement('img');
        image.src = scan.thumbnail;
        image.alt = `Face scan from ${formatDate(scan.created_at)}`;
        image.loading = 'lazy';
        thumb.append(image);
      } else {
        thumb.textContent = (scan.skin_type || 'DG').slice(0, 2).toUpperCase();
      }

      const copy = document.createElement('div');
      copy.className = 'timeline-copy';
      const title = document.createElement('strong');
      title.textContent = formatDate(scan.created_at, true);
      const meta = document.createElement('span');
      meta.textContent = describeScan(scan);
      copy.append(title, meta);
      if (scan.note) {
        const note = document.createElement('p');
        note.textContent = scan.note;
        copy.append(note);
      }

      const score = document.createElement('div');
      score.className = 'timeline-score';
      const strong = document.createElement('strong');
      strong.textContent = String(numericScore(scan));
      const label = document.createElement('span');
      const previous = scans[index + 1];
      if (previous) {
        const delta = numericScore(scan) - numericScore(previous);
        label.textContent = `${signed(delta)} vs prev`;
        label.classList.toggle('is-up', delta > 0);
        label.classList.toggle('is-down', delta < 0);
      } else {
        label.textContent = 'score';
      }
      score.append(strong, label);

      item.append(thumb, copy, score);
      fragment.append(item);
    });
    container.append(fragment);
  }

  async function load() {
    try {
      const data = await window.DG.api('/api/progress');
      renderLatest(data);
      renderChart(data.scans || []);
      renderHistory(data.history || []);
      renderBadges(data.badges || {});
      renderTimeline(data.scans || []);
    } catch (error) {
      window.DG.toast(error.message || 'Could not load your progress.', 'error');
      const headline = document.getElementById('latestHeadline');
      if (headline) headline.textContent = 'Your progress could not be loaded.';
    }
  }

  renderFacts();
  document.addEventListener('DOMContentLoaded', load);
})();
