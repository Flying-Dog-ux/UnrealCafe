/**
 * ============================================================
 *  /notebook — 友邻录
 *  /notebook/<id> — 朋友寄存的早期个人主页
 *
 *  Everything is inline HTML/CSS/SVG: no images, no webfonts, no
 *  network. The friend data lives in src/data/friends.js.
 * ============================================================
 */

import './notebook.css';
import { FRIENDS, NOTEBOOK_META, findFriend } from '../data/friends.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ESCAPES[ch]);

function createDisposer() {
  const cleanups = new Set();
  let disposed = false;
  return {
    add(fn) {
      if (typeof fn === 'function') cleanups.add(fn);
    },
    listen(target, type, handler, options) {
      if (!target?.addEventListener) return;
      target.addEventListener(type, handler, options);
      this.add(() => target.removeEventListener(type, handler, options));
    },
    raf(fn) {
      const id = requestAnimationFrame(fn);
      this.add(() => cancelAnimationFrame(id));
      return id;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const fn of cleanups) {
        try {
          fn();
        } catch {
          /* keep disposing */
        }
      }
      cleanups.clear();
    },
  };
}

function friendRows() {
  return FRIENDS.map((friend, index) => {
    const tags = (friend.tags || []).slice(0, 3).join(' / ');
    const external = friend.url
      ? `<a class="nb__friend-ext" href="${esc(friend.url)}" target="_blank" rel="noreferrer noopener"
             aria-label="${esc(friend.name)}现在的网站（新窗口打开）" title="去${esc(friend.name)}现在的网站">↗</a>`
      : '';
    return `
      <li class="nb__friend-item nb-enter" style="--d:${120 + index * 55}ms">
        <a class="nb__friend" href="/notebook/${esc(friend.id)}"
           style="--friend-accent:${esc(friend.accent)};--friend-soft:${esc(friend.accentSoft)}"
           aria-label="${esc(friend.name)}，${esc(friend.siteTitle)}，打开这份旧主页">
          <span class="nb__friend-mark" aria-hidden="true">${esc(friend.mark)}</span>
          <span class="nb__friend-body">
            <span class="nb__friend-title">
              <b>${esc(friend.name)}</b>
              <span class="nb__friend-site">${esc(friend.siteTitle)}</span>
              <i class="nb__friend-arrow" aria-hidden="true">→</i>
            </span>
            <span class="nb__friend-blurb">${esc(friend.blurb)}</span>
            <span class="nb__friend-tags">${esc(tags)}</span>
          </span>
          <span class="nb__friend-date" aria-hidden="true">${esc(friend.archived.slice(5))}</span>
        </a>
        ${external}
      </li>`;
  }).join('');
}

function indexMarkup() {
  const meta = NOTEBOOK_META;
  return `
    <div class="nb__room" aria-hidden="true">
      <span class="nb__room-wall"></span>
      <span class="nb__room-glow"></span>
      <span class="nb__room-desk"></span>
      <span class="nb__room-seam"></span>
    </div>

    <header class="nb__top nb-enter" style="--d:20ms">
      <a class="nb__back" href="/" aria-label="返回咖啡馆">
        <span class="nb__back-arrow" aria-hidden="true">←</span>
        <span class="nb__back-text"><b>返回咖啡馆</b><i>BACK TO CAFÉ</i></span>
      </a>
      <p class="nb__folio"><span>UNREAL CAFE</span><i aria-hidden="true"></i><span>NOTEBOOK / 05</span></p>
    </header>

    <main class="nb__stage">
      <article class="nb__book" aria-labelledby="nb-title">
        <span class="nb__tape nb__tape--tl" aria-hidden="true"></span>
        <span class="nb__tape nb__tape--tr" aria-hidden="true"></span>
        <span class="nb__tape nb__tape--br" aria-hidden="true"></span>

        <section class="nb__page nb__page--left">
          <div class="nb__rings" aria-hidden="true">
            <i></i><i></i><i></i><i></i><i></i><i></i>
          </div>
          <p class="nb__eyebrow nb-enter" style="--d:80ms">ADDRESS BOOK · 第 05 本</p>
          <h1 class="nb__title nb-enter" id="nb-title" style="--d:120ms">${esc(meta.title)}</h1>
          <p class="nb__latin nb-enter" style="--d:170ms">${esc(meta.latin)}</p>
          <p class="nb__intro nb-enter" style="--d:220ms">${esc(meta.intro)}</p>

          <div class="nb__note nb-enter" style="--d:290ms">
            <span class="nb__note-pin" aria-hidden="true"></span>
            <p>${esc(meta.hint)}</p>
          </div>

          <div class="nb__stamp" aria-hidden="true">
            <span>手写</span><span>补录中</span>
          </div>

          <p class="nb__turn nb-enter" style="--d:360ms" aria-hidden="true">
            名字都在右边
            <svg viewBox="0 0 64 24" fill="none">
              <path d="M2 15c14-9 34-11 54-4" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" />
              <path d="M48 6l8 5-9 5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </p>

          <div class="nb__meta nb-enter" style="--d:420ms">
            <p><span>LAST UPDATED</span><b>${esc(meta.lastUpdated)}</b></p>
            <p><span>VISITS</span><b>${String(meta.visits).padStart(6, '0')}</b></p>
          </div>

          <p class="nb__handover nb-enter" style="--d:480ms">${esc(meta.handover)}</p>
        </section>

        <div class="nb__gutter" aria-hidden="true">
          <span class="nb__stitch"></span>
          <span class="nb__ribbon"></span>
        </div>

        <section class="nb__page nb__page--right" aria-label="朋友们的旧主页">
          <div class="nb__list-head">
            <span>NO.</span>
            <span>FRIEND / 名字与地址</span>
            <span>ARCHIVED</span>
          </div>
          <ol class="nb__friends">
            ${friendRows()}
          </ol>
          <div class="nb__pending" aria-hidden="true">
            <span>待补录</span>
            <p>还有几个地址在朋友的抽屉里。<br />下次来的时候记得问。</p>
            <i>↳</i>
          </div>
          <div class="nb__list-foot">
            <span class="nb__count">${String(FRIENDS.length).padStart(2, '0')} 位朋友</span>
            <span class="nb__list-note">名字下面没有横线的，是地址还没交上来。</span>
          </div>
          <span class="nb__stain" aria-hidden="true"></span>
        </section>
      </article>

      <aside class="nb__after nb-enter" style="--d:560ms">
        <div class="nb__webring" role="group" aria-label="${esc(NOTEBOOK_META.webring.label)}">
          <span class="nb__webring-label">${esc(NOTEBOOK_META.webring.name)}</span>
          <span class="nb__webring-note">${esc(NOTEBOOK_META.webring.note)}</span>
          ${
            FRIENDS.length > 1
              ? `<div class="nb__webring-links">
                   <button type="button" data-ring="prev">← 上一站</button>
                   <button type="button" data-ring="random">随便走走</button>
                   <button type="button" data-ring="next">下一站 →</button>
                 </div>`
              : `<span class="nb__webring-empty">互链还没串起来。等更多地址交上来，再把这条线接上。</span>`
          }
        </div>
        <div class="nb__badges" aria-hidden="true">
          <span>BEST VIEWED<br />1024 × 768</span>
          <span>NO COOKIES<br />HAND CODED</span>
          <span>MADE IN<br />A CAFÉ</span>
        </div>
      </aside>
    </main>

    <footer class="nb__bottom nb-enter" style="--d:620ms">
      <a class="nb__bottom-link" href="/"><span aria-hidden="true">←</span> 返回咖啡馆</a>
      <p class="nb__bottom-note">本子一直摊在三号桌上 · 地址随时可以补写</p>
      <a class="nb__bottom-link nb__bottom-link--next" href="/coffee">桌角那杯咖啡 <span aria-hidden="true">→</span></a>
    </footer>`;
}

function ringTarget(direction) {
  if (direction === 'random') return FRIENDS[Math.floor(Math.random() * FRIENDS.length)];
  if (direction === 'prev') return FRIENDS[FRIENDS.length - 1];
  return FRIENDS[0];
}

function goTo(context, path) {
  if (typeof context.navigate === 'function') context.navigate(path);
  else window.location.assign(path);
}

/* ── Friend's archived homepage ──────────────────────────────────────── */

function updates(profile) {
  const list = Array.isArray(profile.updates) ? profile.updates : [];
  return list
    .map(
      (update, index) => `
        <li class="${index === 0 ? 'is-new' : ''}">
          <span class="fp__update-date">${esc(update.date)}</span>
          <span class="fp__update-text">${esc(update.text)}</span>
          ${index === 0 ? '<span class="fp__new" aria-label="最新">NEW!</span>' : ''}
        </li>`,
    )
    .join('');
}

function guestbook(profile) {
  const list = Array.isArray(profile.guestbook) ? profile.guestbook : [];
  return list
    .map(
      (entry) => `
        <tr>
          <th scope="row"><b>${esc(entry.name)}</b><span>${esc(entry.date)}</span></th>
          <td>${esc(entry.text)}</td>
        </tr>`,
    )
    .join('');
}

function uniqueModule(friend) {
  // One demo module for 阿栗. New friends use the shared template above;
  // add a case here only when a real friend sends something bespoke.
  if (friend.id === 'ali') {
    return `
      <section class="fp__section fp__scraps" id="scraps">
        <h3 class="fp__h3"><span aria-hidden="true">✂</span> 纸片 / PAPER SCRAPS</h3>
        <p class="fp__lead">剪下来的东西都贴在这里。原件的背面还写着字。</p>
        <div class="fp__scrap-grid">
          <span class="fp__scrap fp__scrap--a"><i>车票 01</i><b>城南 → 下北泽</b><em>1998.11.03</em></span>
          <span class="fp__scrap fp__scrap--b"><i>糖纸</i><b>薄荷味</b><em>舍不得扔</em></span>
          <span class="fp__scrap fp__scrap--c"><i>杂志剪报</i><b>一把绿椅子</b><em>第 42 页</em></span>
        </div>
      </section>`;
  }
  return '';
}

function profileMarkup(friend) {
  const p = friend.profile;
  const meta = NOTEBOOK_META;
  const latestUpdate = Array.isArray(p.updates) && p.updates[0] ? p.updates[0].date : '——';
  const index = FRIENDS.findIndex((item) => item.id === friend.id);
  const prev = FRIENDS[(index - 1 + FRIENDS.length) % FRIENDS.length];
  const next = FRIENDS[(index + 1) % FRIENDS.length];
  return `
    <div class="fp__wall" aria-hidden="true"><span></span></div>
    <div class="fp__frame">
      <header class="fp__top">
        <a class="fp__crumb" href="/notebook"><span aria-hidden="true">←</span> 友邻录 / ADDRESS BOOK</a>
        <p class="fp__archive">ARCHIVE // ${esc(friend.archived)} · 从旧硬盘里翻出来的首页</p>
        <a class="fp__cafe" href="/">UNREAL CAFE</a>
      </header>

      <div class="fp__marquee" aria-hidden="true">
        <div class="fp__marquee-track">
          <span>${esc(friend.marquee)}</span><span>${esc(friend.marquee)}</span>
        </div>
      </div>

      <div class="fp__body">
        <aside class="fp__sidebar">
          <div class="fp__avatar" aria-hidden="true"><span>${esc(friend.mark)}</span></div>
          <h1 class="fp__name">${esc(friend.name)}</h1>
          <p class="fp__latin">${esc(friend.latin)}</p>
          <p class="fp__site">${esc(friend.siteTitle)}<br /><span>${esc(friend.siteLatin)}</span></p>
          <p class="fp__blurb">${esc(friend.blurb)}</p>

          <dl class="fp__facts">
            <div><dt>EST.</dt><dd>${esc(friend.est)}</dd></div>
            <div><dt>ARCHIVED</dt><dd>${esc(friend.archived)}</dd></div>
            <div><dt>BROWSER</dt><dd>800 × 600</dd></div>
          </dl>

          <nav class="fp__nav" aria-label="本页目录">
            <a href="#about">→ 关于我</a>
            <a href="#now">→ 最近在做</a>
            <a href="#guestbook">→ 留言板</a>
          </nav>

          <div class="fp__counter" aria-label="访问计数 008842">
            <span class="fp__counter-label">VISITORS</span>
            <span class="fp__counter-digits">008842</span>
          </div>

          ${
            friend.url
              ? `<a class="fp__visit" href="${esc(friend.url)}" target="_blank" rel="noreferrer noopener">去现在的网站 <span aria-hidden="true">↗</span></a>`
              : `<p class="fp__visit fp__visit--empty">现在的网址<br />还没交上来</p>`
          }

          <div class="fp__badges" aria-hidden="true">
            <span>NO<br />FRAMES</span><span>IE 5.5<br />SAFE</span>
          </div>
        </aside>

        <main class="fp__main">
          <section class="fp__hero">
            <p class="fp__kicker">WELCOME TO MY HOMEPAGE !</p>
            <h2>${esc(p.headline)}</h2>
            <p class="fp__hero-note">最近更新：${esc(latestUpdate)} · 本站正在缓慢施工中</p>
            <div class="fp__construction" aria-hidden="true">
              <span>施工中</span>
              <em>UNDER CONSTRUCTION · 本页永远差最后 10%</em>
            </div>
          </section>

          <section class="fp__section" id="about">
            <h3 class="fp__h3"><span aria-hidden="true">§</span> 关于我 / ABOUT ME</h3>
            ${(Array.isArray(p.about) ? p.about : [])
              .map((paragraph) => `<p class="fp__paragraph">${esc(paragraph)}</p>`)
              .join('')}
            ${
              Array.isArray(p.loves) && p.loves.length
                ? `<ul class="fp__loves">${p.loves.map((love) => `<li>${esc(love)}</li>`).join('')}</ul>`
                : ''
            }
          </section>

          <section class="fp__section" id="now">
            <h3 class="fp__h3"><span aria-hidden="true">●</span> ${esc(friend.nowTitle)}</h3>
            <p class="fp__now">${esc(friend.now)}</p>
            <ul class="fp__updates">
              ${updates(p)}
            </ul>
          </section>

          ${uniqueModule(friend)}

          <section class="fp__section" id="guestbook">
            <h3 class="fp__h3"><span aria-hidden="true">✉</span> 留言板 / GUESTBOOK</h3>
            <table class="fp__table fp__guestbook">
              <tbody>${guestbook(p)}</tbody>
            </table>
            <p class="fp__fineprint">留言请写在咖啡馆的纸巾上，交给吧台。会有人抄进来的。</p>
          </section>

          <footer class="fp__footer">
            ${
              FRIENDS.length > 1
                ? `<nav class="fp__ring" aria-label="友邻互链">
                     <a href="/notebook/${esc(prev.id)}">← ${esc(prev.name)}</a>
                     <button type="button" data-random-friend>随便走走</button>
                     <a href="/notebook/${esc(next.id)}">${esc(next.name)} →</a>
                   </nav>`
                : `<p class="fp__ring-empty">友邻互链还没有串起来。等更多地址交上来，再把这条线接上。</p>`
            }
            <p class="fp__footer-note">${esc(meta.webring.name)} · 本页是寄存的旧主页备份 · 网页由朋友手写</p>
            <a class="fp__footer-back" href="/notebook">← 回到友邻录</a>
          </footer>
        </main>
      </div>
    </div>`;
}

/**
 * The address book's own 404: a page torn out of the notebook. It is not a
 * friend's site and does not pretend to be one — it is the empty slot where
 * that site would have been.
 */
function notFoundMarkup({ param, rest = [], path = '' }) {
  const requested = path || (param ? `/notebook/${param}${rest.length ? `/${rest.join('/')}` : ''}` : '/notebook');
  const others = FRIENDS.filter((friend) => friend.id !== param);
  const suggestions = (others.length ? others : FRIENDS).slice(0, 3);
  const deep = rest.length > 0;
  return `
    <div class="fp__wall" aria-hidden="true"><span></span></div>

    <header class="nf__top">
      <a class="fp__crumb" href="/notebook"><span aria-hidden="true">←</span> 友邻录 / ADDRESS BOOK</a>
      <p class="nf__code">HTTP 404 · PAGE TORN OUT</p>
      <a class="fp__cafe" href="/">UNREAL CAFE</a>
    </header>

    <main class="nf__stage">
      <article class="nf__page" aria-labelledby="nf-title">
        <span class="nf__tape nf__tape--a" aria-hidden="true"></span>
        <span class="nf__tape nf__tape--b" aria-hidden="true"></span>
        <span class="nf__number" aria-hidden="true">404</span>

        <div class="nf__stamp" aria-hidden="true">
          <b>404</b>
          <span>PAGE<br />TORN OUT</span>
        </div>

        <p class="nf__eyebrow">ADDRESS BOOK · ${deep ? 'NO SUCH STREET' : 'NO SUCH PAGE'}</p>
        <h1 class="nf__title" id="nf-title">这一页<br />被撕掉了</h1>
        <p class="nf__latin">THE PAGE IS GONE</p>

        <p class="nf__lede">
          地址簿里没有这一页。可能是朋友把门牌摘走了，可能是你抄错了一个字，
          也可能它本来就还没被写下来。
        </p>

        <div class="nf__address">
          <span class="nf__address-label">你按图索骥的地址 / REQUESTED</span>
          <code>${esc(requested)}</code>
          <span class="nf__address-meta"><i aria-hidden="true"></i> STATUS · LOST BETWEEN PAGES</span>
        </div>

        <ol class="nf__reasons">
          <li><b>01</b><span>朋友换了新地址，旧门牌还留在这儿。</span></li>
          <li><b>02</b><span>你抄错了一个字。本子上的字本来就不太好认。</span></li>
          <li><b>03</b><span>这一页还没写，或者被谁借走了。</span></li>
        </ol>

        <div class="nf__actions">
          <a class="nf__primary" href="/notebook">回到友邻录 <span aria-hidden="true">→</span></a>
          <a class="nf__secondary" href="/">回到咖啡馆</a>
          <button class="nf__dice" type="button" data-404-random>随便翻一页 <span aria-hidden="true">↻</span></button>
        </div>

        <p class="nf__hand">拾到这一页的人，请交还吧台。<span>— 三号桌</span></p>
        <span class="nf__stain" aria-hidden="true"></span>
      </article>

      <aside class="nf__suggest" aria-label="也许你想找的朋友">
        <p class="nf__suggest-label">也许你想找的是 / MAYBE</p>
        <div class="nf__suggest-list">
          ${suggestions
            .map(
              (friend) => `
            <a href="/notebook/${esc(friend.id)}" style="--friend-accent:${esc(friend.accent)}">
              <span class="nf__suggest-mark" aria-hidden="true">${esc(friend.mark)}</span>
              <span class="nf__suggest-body"><b>${esc(friend.name)}</b><i>${esc(friend.siteTitle)}</i></span>
              <span class="nf__suggest-arrow" aria-hidden="true">→</span>
            </a>`,
            )
            .join('')}
        </div>
        <p class="nf__suggest-note">如果确认地址没错，那就是朋友把门牌摘了。<br />下次来的时候再问一声。</p>
        <span class="nf__suggest-clip" aria-hidden="true"></span>
      </aside>
    </main>

    <footer class="nf__foot">
      <a href="/notebook"><span aria-hidden="true">←</span> 友邻录</a>
      <span>ERROR 404 · 本子没有这一页</span>
      <a href="/">咖啡馆 <span aria-hidden="true">→</span></a>
    </footer>`;
}

/* ── Mount ───────────────────────────────────────────────────────────── */

export function mountNotebookPage(root, context = {}) {
  const disposer = createDisposer();
  const param = typeof context.param === 'string' && context.param ? context.param : null;
  const rest = Array.isArray(context.rest) ? context.rest : [];
  const friend = param && rest.length === 0 ? findFriend(param) : null;
  const notFound = Boolean(param) && !friend;

  const el = document.createElement('section');
  el.className = notFound
    ? 'nb nb--404 is-entering'
    : `nb${param ? ' nb--friend' : ''}${friend ? ` nb--${friend.id}` : ''} is-entering`;
  el.tabIndex = -1;
  el.setAttribute('role', 'region');

  if (!param) {
    el.setAttribute('aria-labelledby', 'nb-title');
    el.innerHTML = indexMarkup();
    document.title = '友邻录 · 笔记本 · UNREAL CAFE';
  } else if (friend) {
    el.style.setProperty('--fp-accent', friend.accent);
    el.style.setProperty('--fp-soft', friend.accentSoft);
    el.innerHTML = profileMarkup(friend);
    el.classList.add(`fp--${friend.theme}`);
    el.setAttribute('aria-label', `${friend.name}的旧主页：${friend.siteTitle}`);
    document.title = `${friend.name} · ${friend.siteTitle} · 友邻录`;
  } else {
    el.setAttribute('aria-labelledby', 'nf-title');
    el.innerHTML = notFoundMarkup({
      param,
      rest,
      path: context.path || `${window.location.pathname}`,
    });
    document.title = '404 · 这一页被撕掉了 · 友邻录';
  }

  root.replaceChildren(el);

  /* 旧主页之间的"随便走走" */
  el.querySelectorAll('[data-random-friend]').forEach((button) => {
    disposer.listen(button, 'click', () => {
      const others = FRIENDS.filter((item) => item.id !== friend?.id);
      const target = others[Math.floor(Math.random() * others.length)] ?? FRIENDS[0];
      goTo(context, `/notebook/${target.id}`);
    });
  });

  /* 404 上的"随便翻一页" */
  el.querySelectorAll('[data-404-random]').forEach((button) => {
    disposer.listen(button, 'click', () => {
      const others = FRIENDS.filter((item) => item.id !== param);
      const target = others[Math.floor(Math.random() * others.length)] ?? FRIENDS[0];
      goTo(context, `/notebook/${target.id}`);
    });
  });

  /* 友邻录底部的互链：上一站 / 随便走走 / 下一站 */
  el.querySelectorAll('[data-ring]').forEach((button) => {
    disposer.listen(button, 'click', () => {
      const target = ringTarget(button.dataset.ring);
      if (!target) return;
      goTo(context, `/notebook/${target.id}`);
    });
  });

  /* On a friend page Esc goes up one level, not all the way home. */
  if (param) {
    disposer.listen(
      window,
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || event.metaKey || event.ctrlKey || event.altKey) return;
        event.preventDefault();
        event.stopPropagation();
        if (context.navigate) context.navigate('/notebook');
        else window.location.assign('/notebook');
      },
      true,
    );
  }

  try {
    el.focus({ preventScroll: true });
  } catch {
    /* ignore */
  }

  disposer.raf(() => {
    disposer.raf(() => {
      el.classList.remove('is-entering');
      el.classList.add('is-entered');
    });
  });

  return {
    destroy() {
      disposer.dispose();
      el.remove();
    },
  };
}
