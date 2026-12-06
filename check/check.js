#!/usr/bin/env node
/* Step Rivals regression check.
   Usage: node check.js /path/to/index.html
   Runs: script syntax, 4 phone sizes x 2 languages at normal text, iPhone Safari zoom 150/200%,
   Android text 130/160%, and a play-mode smoke test (Grandma tap-to-throw).
   Exit 0 = PASS, 1 = FAIL. Writes report.md and screenshots next to this file. */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { chromium, devices } = require('playwright');
const FILE = path.resolve(process.argv[2] || '');
const OUT = path.join(__dirname, 'last-run'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
if (!fs.existsSync(FILE)) { console.error('FAIL: file not found: ' + FILE); process.exit(1); }

const fails = [], rows = [];
const fail = (where, what) => fails.push(`${where}: ${what}`);

// 1. syntax
const html = fs.readFileSync(FILE, 'utf8');
const js = (html.match(/<script>([\s\S]*?)<\/script>/g) || []).pop() || '';
fs.writeFileSync(path.join(OUT, 'app.js'), js.replace(/^<script>|<\/script>$/g, ''));
try { execFileSync(process.execPath, ['--check', path.join(OUT, 'app.js')], { stdio: 'pipe' }); rows.push(['Syntax', 'pass']); }
catch (e) { fail('Syntax', String(e.stderr).split('\n').slice(0, 4).join(' ')); }

// in-page probe: overflow, small tap targets, crowded garden labels, overlapping toys
const PROBE = (checkTargets) => {
  const W = innerWidth, o = { overflowX: document.documentElement.scrollWidth - W, small: [], garden: [], toys: [] };
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const topEl = e => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return h && (e === h || e.contains(h)); };
  if (checkTargets) document.querySelectorAll('button,a,input,label.drop').forEach(e => {
    if (!vis(e) || !topEl(e)) return; const r = e.getBoundingClientRect();
    if (r.width < 44 || r.height < 44) o.small.push(`${e.className || e.tagName} "${(e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 16)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
  });
  document.querySelectorAll('.garden .grow').forEach(row => {
    const s = [...row.querySelectorAll('.gc small')].filter(x => x.textContent && vis(x)).map(x => x.getBoundingClientRect());
    for (let i = 1; i < s.length; i++) if (s[i].left < s[i - 1].right - 1) { o.garden.push('labels overlap'); break; }
  });
  const t = [...document.querySelectorAll('#play .toy')].map(x => x.getBoundingClientRect());
  for (let i = 1; i < t.length; i++) if (t[i].left < t[i - 1].right - 1) o.toys.push('toys overlap');
  return o;
};
const SCALE = f => { for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules } catch (e) { continue }
  const walk = rs => { for (const r of rs) { if (r.cssRules) walk(r.cssRules); const fz = r.style && r.style.fontSize, m = fz && fz.match(/^([\d.]+)px$/);
    if (m) r.style.setProperty('font-size', (m[1] * f) + 'px', r.style.getPropertyPriority('font-size')); } }; walk(rs); } };

const CASES = [
  ['iPhone SE', devices['iPhone SE'], 1, true], ['iPhone 15', devices['iPhone 15'], 1, true],
  ['Android 360', { ...devices['Galaxy S9+'] }, 1, true], ['iPhone 15 landscape', devices['iPhone 15 landscape'], 1, true],
  ['Safari zoom 150%', { viewport: { width: 250, height: 445 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, 1, false],
  ['Safari zoom 200%', { viewport: { width: 188, height: 334 }, deviceScaleFactor: 4, isMobile: true, hasTouch: true }, 1, false],
  ['Android text 130%', { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 1.3, false],
  ['Android text 160%', { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, 1.6, false],
];

(async () => {
  const b = await chromium.launch();
  for (const [name, dev, scale, targets] of CASES) for (const lang of ['en', 'zh']) {
    const who = lang === 'zh' ? 'b' : 'a', key = `${name} / ${lang === 'zh' ? 'Grandma (中文)' : 'You (EN)'}`;
    const ctx = await b.newContext(dev); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await ctx.addInitScript(([l, w]) => { localStorage.setItem('sr-lang', l); localStorage.setItem('sr-me', w); }, [lang, who]);
    const slug = (name + '-' + lang).replace(/\W+/g, '-');
    try {
      await p.goto('file://' + FILE); await p.waitForSelector('.petb', { timeout: 8000 });
      if (scale !== 1) { await p.evaluate(SCALE, scale); await p.click('[data-act=wk][data-n="-1"] >> nth=0'); await p.click('[data-act=wk][data-n="1"] >> nth=0'); }
      await p.waitForTimeout(600);
      const res = {};
      res.home = await p.evaluate(PROBE, targets); await p.screenshot({ path: `${OUT}/${slug}-home.png` });
      await p.click('.petb'); await p.waitForTimeout(600);
      res.play = await p.evaluate(PROBE, targets); await p.screenshot({ path: `${OUT}/${slug}-play.png` });
      // smoke: throw the ball by tapping it; Bao must react (bubble or +1 XP) within 4 s
      await p.click('#play .toy[data-k=ball]');
      const reacted = await p.waitForFunction(() => document.querySelector('#play .xpop') || (document.querySelector('#play .say:not([hidden])') && /\S/.test(document.querySelector('#play .say').textContent)), null, { timeout: 4000 }).then(() => true).catch(() => false);
      if (!reacted) fail(key, 'Bao did not react to a thrown ball');
      await p.waitForTimeout(2500); await p.click('[data-act=pclose]');
      await p.click('[data-act=log] >> visible=true'); await p.waitForTimeout(400);
      res.log = await p.evaluate(PROBE, targets); await p.keyboard.press('Escape');
      await p.click('[data-act=pg][data-p=me] >> visible=true'); await p.waitForTimeout(500);
      res.me = await p.evaluate(PROBE, targets); await p.screenshot({ path: `${OUT}/${slug}-me.png`, fullPage: true });
      for (const [pg, r] of Object.entries(res)) {
        if (r.overflowX > 0) fail(key, `${pg}: sideways scroll ${r.overflowX}px`);
        if (r.small.length) fail(key, `${pg}: tap targets under 44px: ${[...new Set(r.small)].join(', ')}`);
        if (r.garden.length) fail(key, `${pg}: garden numbers overlap`);
        if (r.toys.length) fail(key, `${pg}: toy buttons overlap`);
      }
    } catch (e) { fail(key, 'run stopped: ' + e.message.split('\n')[0]); }
    if (errs.length) fail(key, 'page errors: ' + errs.slice(0, 3).join(' | '));
    rows.push([key, fails.some(f => f.startsWith(key)) ? 'FAIL' : 'pass']);
    await ctx.close();
  }
  await b.close();
  const ok = !fails.length;
  const md = `# Step Rivals check: ${ok ? 'PASS' : 'FAIL'}\n\nRun: ${new Date().toISOString()}\nFile: ${FILE}\n\n| Case | Result |\n|---|---|\n${rows.map(r => `| ${r[0]} | ${r[1]} |`).join('\n')}\n\n${ok ? 'No problems found.' : '## Failures\n' + fails.map(f => '- ' + f).join('\n')}\n\nScreenshots: ${OUT}\n`;
  fs.writeFileSync(path.join(__dirname, 'report.md'), md);
  console.log(md); process.exit(ok ? 0 : 1);
})();
