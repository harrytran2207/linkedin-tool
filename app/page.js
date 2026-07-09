'use client';

import { useState } from 'react';

/* ---------- helpers (ported 1:1 from the original script) ---------- */

function wordCount(text) {
  return (text.trim().match(/\S+/g) || []).length;
}

function makeSlug(line) {
  let s = line.trim().toLowerCase();
  s = s.replace(/['’"]/g, '');
  s = s.replace(/[^a-z0-9\s-]/g, '');
  s = s.replace(/\s+/g, '-').replace(/-+/g, '-').replace(/(^-|-$)/g, '');
  if (s.length > 60) s = s.slice(0, 60).replace(/-[^-]*$/, '');
  return s;
}

const GENERIC_OPENERS = [
  'excited to share', 'thrilled to announce', 'i am happy to', "i'm happy to",
  "in today's fast-paced", "in today's world", 'just wrapped up', 'i am pleased to',
  'big news', 'huge announcement',
];
const PROMO_WORDS = ['buy now', 'sign up today', 'book a demo now', "don't miss out", 'limited time', 'act now', 'our product can', 'get started today'];
const EDU_WORDS = ['how to', "here's what", "here's why", 'the key is', 'framework', 'step 1', 'lesson learned', 'in this post', 'what i learned', 'breakdown'];

function countMatches(text, list) {
  const low = text.toLowerCase();
  return list.reduce((acc, w) => acc + (low.split(w).length - 1), 0);
}

function computeCats(text, currentType) {
  const firstLine = (text.split('\n')[0] || '').trim();
  const firstLineWords = wordCount(firstLine);
  const cats = {};

  // --- A. Opening line & URL slug (15) ---
  const noHashtag = !firstLine.startsWith('#');
  const isGeneric = GENERIC_OPENERS.some((p) => firstLine.toLowerCase().includes(p));
  const lenOk = firstLineWords >= 4 && firstLineWords <= 22;
  cats.A = {
    name: 'Opening line & URL slug', max: 15,
    checks: [
      { label: 'No hashtag as the opening line', why: noHashtag ? 'Good — the slug will be built from real keywords.' : 'Hashtag openers generate a generic, diluted URL slug.', tier: 'amber', max: 7, passed: noHashtag },
      { label: 'Not a generic filler opener', why: isGeneric ? 'Phrases like "Excited to share..." push your real keyword out of the slug and the first thing a reader sees.' : 'Opens with substance rather than a stock phrase.', tier: 'amber', max: 5, passed: !isGeneric },
      { label: 'Opening line is a clear, well-formed phrase', why: lenOk ? 'Length is reasonable for a legible slug.' : 'At ' + firstLineWords + ' words, this reads as too terse or too rambling to form a clean slug.', tier: 'gray', max: 3, passed: lenOk },
    ],
  };

  // --- B. Structure for extractability (25) ---
  const nonEmptyLines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const openingLines = nonEmptyLines.slice(0, 2).join(' ');
  const openingWords = wordCount(openingLines);
  const hasDirectAnswer = openingWords >= 8 && openingWords <= 75;
  const qaMatches = (text.match(/^.*\?\s*$/gm) || []).length;
  const listMatches = (text.match(/^\s*([-*•]|\d+[.)])\s+/gm) || []).length;
  cats.B = {
    name: 'Structure for extractability', max: 25,
    checks: [
      { label: 'Direct answer within the opening lines', why: hasDirectAnswer ? 'Opening lines form a complete, substantive thought (' + openingWords + ' words).' : 'First two lines total ' + openingWords + ' words — outside the ~8-75 word range that reads as a complete opening thought (too short = no real content yet, too long = no clear lead before the detail starts).', tier: 'amber', max: 8, passed: hasDirectAnswer },
      { label: 'Question-led subheading with a short answer beneath', why: qaMatches >= 1 ? 'At least one question-style line found.' : 'No line ends in "?" — add a subheading like "Why does X matter?" with a short answer under it.', tier: 'amber', max: 9, passed: qaMatches >= 1 },
      { label: 'Bulleted/numbered list or clearly separated points', why: listMatches >= 2 ? listMatches + ' list-style lines found.' : listMatches === 1 ? 'Only 1 list-style line — use 2+ for easier extraction.' : 'No bullet/numbered list found — break out at least 2 lines.', tier: 'amber', max: 8, passed: listMatches >= 2, partial: listMatches === 1 ? 4 : null },
    ],
  };

  // --- C. Length fit (15) ---
  const words = wordCount(text);
  let lenScore = 0, lenNote = '';
  if (currentType === 'post') {
    if (words >= 200 && words <= 300) { lenScore = 15; lenNote = 'In the 200-300 word sweet spot for posts.'; }
    else if (words >= 150 && words <= 350) { lenScore = 10; lenNote = 'Acceptable range (150-350), just outside the 200-300 sweet spot.'; }
    else { lenScore = 4; lenNote = 'At ' + words + ' words, well outside the post range (200-300 ideal, 150-350 acceptable).'; }
  } else {
    if (words >= 600 && words <= 1200) { lenScore = 15; lenNote = 'In the 600-1200 word compromise band for articles.'; }
    else if (words >= 500 && words <= 2000) { lenScore = 10; lenNote = "Within Semrush's confirmed 500-2000 range, just outside the 600-1200 sweet spot."; }
    else { lenScore = 4; lenNote = 'At ' + words + ' words, outside the article range (600-1200 ideal, 500-2000 acceptable).'; }
  }
  cats.C = {
    name: 'Length fit for format', max: 15,
    checks: [{ label: (currentType === 'post' ? 'Post' : 'Article') + ' length: ' + words + ' words', why: lenNote, tier: 'amber', max: 15, passed: lenScore === 15, scoreOverride: lenScore }],
  };

  // --- D. Substance & specificity (25) ---
  const excludedWords = ['This', 'That', 'These', 'Those', 'LinkedIn', 'ChatGPT', 'Here', 'There', 'What', 'When', 'Why', 'How', 'Who', 'Full', 'Author'];
  const capMatches = [];
  text.split('\n').forEach((line) => {
    const clean = line.replace(/^\s*([-*•]|\d+[.)])\s+/, '').trim();
    if (!clean) return;
    [...clean.matchAll(/\b[A-ZÀ-Ý][a-zà-ỹA-Za-z0-9]{2,}\b/g)].forEach((m) => {
      if (m.index === 0) return; // skip the line/bullet-initial word — almost always a sentence start, not a named entity
      if (!excludedWords.includes(m[0])) capMatches.push(m[0]);
    });
  });
  const uniqueCaps = new Set(capMatches);
  const namedScore = uniqueCaps.size >= 3 ? 10 : uniqueCaps.size >= 1 ? 5 : 0;
  const promoHits = countMatches(text, PROMO_WORDS);
  const eduHits = countMatches(text, EDU_WORDS);
  const eduScore = eduHits > promoHits ? 10 : (eduHits === promoHits && eduHits > 0) ? 6 : 0;
  const hasDate = /\b(20[2-3]\d)\b/.test(text) || /(this week|this quarter|this month|recently)/i.test(text);
  cats.D = {
    name: 'Substance & specificity', max: 25,
    checks: [
      { label: 'Names specific companies, tools, or people', why: uniqueCaps.size >= 3 ? 'Found ' + uniqueCaps.size + ' likely named entities (double-check by eye — this is a rough heuristic).' : uniqueCaps.size >= 1 ? 'Only ' + uniqueCaps.size + ' found — naming more specifics tends to help (heuristic, verify by eye).' : 'No specific names detected — reads as generic.', tier: 'green', max: 10, passed: uniqueCaps.size >= 3, scoreOverride: namedScore },
      { label: 'Educational framing outweighs promotional language', why: eduHits > promoHits ? 'Educational language outweighs promotional language.' : eduHits === promoHits && eduHits > 0 ? 'Roughly balanced — lean further toward how-to framing.' : 'Promotional language outweighs (or no educational markers found).', tier: 'green', max: 10, passed: eduHits > promoHits, scoreOverride: eduScore },
      { label: 'Contains a date or timeframe for freshness', why: hasDate ? 'Found a date/timeframe reference.' : 'No specific date or timeframe found — add one to signal recency.', tier: 'amber', max: 5, passed: hasDate },
    ],
  };

  // --- E. Technical hygiene (20) ---
  const hasFakeUnicode = /[\u{1D400}-\u{1D7FF}]/u.test(text);
  const hashtagCount = (text.match(/#\w+/g) || []).length;
  cats.E = {
    name: 'Technical hygiene', max: 20,
    checks: [
      { label: 'No fake-bold/italic Unicode characters', why: hasFakeUnicode ? "Found Unicode math-symbol characters styled as bold/italic — ChatGPT can't parse these as real text at all." : 'Clean — no fake-formatting Unicode detected.', tier: 'green', max: 12, passed: !hasFakeUnicode },
      { label: 'Hashtag count within a reasonable range (≤5)', why: hashtagCount <= 5 ? hashtagCount + ' hashtag(s) — reasonable.' : hashtagCount + ' hashtags — above ~5 can read as spammy.', tier: 'gray', max: 8, passed: hashtagCount <= 5 },
    ],
  };

  return cats;
}

function catScore(cat) {
  return cat.checks.reduce((sum, c) => sum + (c.scoreOverride != null ? c.scoreOverride : (c.passed ? c.max : (c.partial || 0))), 0);
}

/* ---------- component ---------- */

export default function Home() {
  const [draft, setDraft] = useState('');
  const [type, setType] = useState('post');
  const [linkPlacement, setLinkPlacement] = useState('none');
  const [linkTouched, setLinkTouched] = useState(false);
  const [results, setResults] = useState(null);
  const [openCats, setOpenCats] = useState({});

  const words = wordCount(draft);
  const firstLine = (draft.split('\n')[0] || '').trim();

  function onDraftChange(e) {
    const text = e.target.value;
    setDraft(text);
    // gentle auto-suggest for link placement, only before the user has touched the control
    if (!linkTouched) {
      const hasUrl = /(https?:\/\/|www\.)/i.test(text);
      setLinkPlacement(hasUrl ? 'body' : 'none');
    }
  }

  function setLink(v) {
    setLinkPlacement(v);
    setLinkTouched(true);
  }

  function analyze() {
    if (!draft.trim()) {
      setResults({ empty: true });
      return;
    }
    const cats = computeCats(draft, type);
    const order = ['A', 'B', 'C', 'D', 'E'];
    let total = 0;
    const scored = order.map((k) => ({ key: k, cat: cats[k], score: catScore(cats[k]) }));
    scored.forEach((s) => (total += s.score));
    const weakest = scored.slice().sort((a, b) => a.score / a.cat.max - b.score / b.cat.max)[0];

    // auto-expand any category under 70%
    const open = {};
    scored.forEach(({ key, cat, score }) => {
      open[key] = Math.round((score / cat.max) * 100) < 70;
    });
    setOpenCats(open);
    setResults({ scored, total, weakest, linkPlacement });
  }

  function toggleCat(key) {
    setOpenCats((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  // slug preview
  let slugContent;
  if (!firstLine) {
    slugContent = <span style={{ color: 'var(--gray)' }}>— type your first line to preview —</span>;
  } else if (firstLine.startsWith('#')) {
    slugContent = <span className="slug-warn">hashtag-opener-dilutes-slug</span>;
  } else {
    slugContent = <>{makeSlug(firstLine) || '(first line too short to form a slug)'}</>;
  }

  return (
    <div className="wrap">
      <header className="top">
        <span className="tag">Katalon Marketing · internal</span>
        <h1>LinkedIn AI Visibility Scorer</h1>
        <p>
          Scores a post/article draft against a checklist built from LinkedIn Business&apos;s own guidance (June 2026),
          cross-checked against independent studies (Semrush, Scrunch). Every check is tagged by evidence tier — expand any
          category to see exactly why it scored the way it did.
        </p>
      </header>

      <div className="grid">
        <div className="card">
          <h2><span className="step-num">1</span> Paste your draft</h2>
          <div className="seg">
            <button className={type === 'post' ? 'active' : ''} onClick={() => setType('post')}>Post (200–300 words)</button>
            <button className={type === 'article' ? 'active' : ''} onClick={() => setType('article')}>Article (600–1200 words)</button>
          </div>
          <textarea
            value={draft}
            onChange={onDraftChange}
            placeholder={'Paste your post/article draft here...\n\nThe first line will be used to generate the URL slug preview below — exactly how LinkedIn generates the real URL when you publish.'}
          />
          <div className="meta-row">
            <span>{words} words</span>
            <span>First line determines the URL slug</span>
          </div>

          <div className="slugbar">
            <div className="chrome"><span className="dot" /><span className="dot" /><span className="dot" /></div>
            <div className="urlline"><b>linkedin.com</b>/posts/{slugContent}</div>
          </div>

          <div className="link-block">
            <label className="title">
              Link placement <span className="tier-dot t-green" style={{ marginLeft: '4px' }} /> confirmed data available
            </label>
            <div className="seg small">
              <button className={linkPlacement === 'none' ? 'active' : ''} onClick={() => setLink('none')}>No link</button>
              <button className={linkPlacement === 'body' ? 'active' : ''} onClick={() => setLink('body')}>In post body</button>
              <button className={linkPlacement === 'comment' ? 'active' : ''} onClick={() => setLink('comment')}>In first comment</button>
            </div>
            <p className="sub">
              This is the one structural choice in this whole rubric with a real measured trade-off attached (Scrunch, 12K-post
              analysis) — see the panel in results.
            </p>
          </div>

          <button className="analyze-btn" onClick={analyze}>Analyze draft</button>
        </div>

        <div className="card">
          <h2><span className="step-num">2</span> Scoring results</h2>
          <Results results={results} openCats={openCats} toggleCat={toggleCat} />
        </div>
      </div>

      <div className="legend">
        <span><span className="tier-dot t-green" /><b>Green</b> = confirmed by an independent study (Semrush/Scrunch), with a real number attached</span>
        <span><span className="tier-dot t-amber" /><b>Amber</b> = LinkedIn&apos;s own claim, repeated widely, but no isolated effect size measured anywhere</span>
        <span><span className="tier-dot t-gray" /><b>Gray</b> = our own operational heuristic or generic advice, not tied to any citation study</span>
      </div>
      <p className="disclaimer">
        This tool uses heuristics (regex/keyword-matching), not real NLP — the &quot;named entities&quot; and &quot;educational
        vs. promotional tone&quot; checks especially need a human sanity check; treat them as a rough first pass. A low score on
        an amber/gray check means &quot;doesn&apos;t follow a common convention,&quot; not &quot;proven to hurt citations&quot; —
        only green checks have that kind of backing. Full source-by-source table: see <code>evidence-graded-rules.md</code> in
        the companion skill package.
      </p>
    </div>
  );
}

/* ---------- results sub-component ---------- */

function Results({ results, openCats, toggleCat }) {
  if (!results) {
    return (
      <div className="empty-state">
        Paste a draft and click &quot;Analyze draft&quot; to see the score broken down by category. Categories under 70%
        auto-expand so you can see exactly why.
      </div>
    );
  }
  if (results.empty) {
    return <div className="empty-state">Nothing to analyze yet.</div>;
  }

  const { scored, total, weakest, linkPlacement } = results;
  const color = total >= 85 ? 'var(--green)' : total >= 65 ? 'var(--amber)' : 'var(--red)';
  const verdict = total >= 85 ? 'Ready to publish' : total >= 65 ? 'Fix 1-2 items before publishing' : 'Needs significant revision';

  return (
    <div>
      <div className="score-hero">
        <div className="score-badge" style={{ borderColor: color }}>
          <span className="num">{total}</span>
          <span className="den">/ 100</span>
        </div>
        <div className="score-label"><b>{verdict}</b>Overall score across the 5 categories below</div>
      </div>
      <p className="weakest">
        Weakest area: <b>{weakest.cat.name}</b> ({Math.round((weakest.score / weakest.cat.max) * 100)}%) — expanded below.
      </p>

      {scored.map(({ key, cat, score }) => {
        const pct = Math.round((score / cat.max) * 100);
        const barColor = pct < 50 ? 'var(--red)' : pct < 80 ? 'var(--amber)' : 'var(--green)';
        const isOpen = !!openCats[key];
        return (
          <div className={'cat' + (isOpen ? ' open' : '')} key={key}>
            <div className="cat-head" onClick={() => toggleCat(key)}>
              <span>{key}. {cat.name}</span>
              <span className="right">{score}/{cat.max} <span className="chev">▶</span></span>
            </div>
            <div className="cat-bar"><span style={{ width: pct + '%', background: barColor }} /></div>
            <div className="cat-detail">
              {cat.checks.map((c, i) => {
                const dot = c.tier === 'green' ? 't-green' : c.tier === 'amber' ? 't-amber' : 't-gray';
                const earned = c.scoreOverride != null ? c.scoreOverride : (c.passed ? c.max : (c.partial || 0));
                const isFull = earned >= c.max;
                const isNone = earned <= 0;
                const state = isFull ? 'pass' : isNone ? 'fail' : 'partial';
                const icon = isFull ? '✓' : isNone ? '✕' : '±';
                return (
                  <div className="check-row" key={i}>
                    <span className={'check-icon ' + state}>{icon}</span>
                    <div className="check-body">
                      <b><span className={'tier-dot ' + dot} />{c.label}</b>
                      <div className="why">{c.why}</div>
                    </div>
                    <span className={'pt ' + state}>{earned}/{c.max}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      <LinkPanel linkPlacement={linkPlacement} />
    </div>
  );
}

function LinkPanel({ linkPlacement }) {
  let head, body;
  if (linkPlacement === 'none') {
    head = 'No link selected';
    body = <>This check doesn&apos;t apply — nothing to evaluate placement for.</>;
  } else if (linkPlacement === 'body') {
    head = 'Link in post body';
    body = (
      <>
        This is the baseline placement in Scrunch&apos;s study. If your goal is for <b>this post itself</b> to be the cited
        source, this is the safer choice.
      </>
    );
  } else {
    head = 'Link in first comment';
    body = (
      <>
        Trade-off (confirmed, Scrunch): this post&apos;s own citation odds drop <b>~31%</b>, but the linked page gets cited{' '}
        <b>~2x more often</b> (about 47% vs. baseline). Worth it only if you care more about the linked article being cited
        than this post.
      </>
    );
  }
  return (
    <div className="link-result">
      <div className="lr-head"><span className="tier-dot t-green" />Link placement — {head}</div>
      {body}
    </div>
  );
}
