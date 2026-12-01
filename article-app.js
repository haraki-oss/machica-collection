/**
 * 公開サイト - マチデル記事ページ (article.html?id=123)
 * お客様向けのため、訪問者名・選んだ理由などの社内向け項目は取得しない。
 */
(function () {
    const COLUMNS = 'id,facility,spot_name,title,image_url,visit_date,url,summary,ordered,highlights,findings,recommended_for,tips,interaction,card_id';
    const SECTIONS = [
        ['ordered', '注文した料理・体験したこと'],
        ['highlights', '特によかったこと'],
        ['findings', '訪れて気づいたこと'],
        ['recommended_for', 'こんな方におすすめ'],
        ['tips', 'これから訪れる方へ'],
        ['interaction', 'お店の方とのやりとり'],
    ];
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const safe = (u, re) => re.test(u || '') ? u : '';
    const $ = (id) => document.getElementById(id);

    async function load() {
        const id = new URLSearchParams(location.search).get('id');
        if (!id || !/^\d+$/.test(id)) {
            $('article').innerHTML = '<p class="article-msg">記事が見つかりませんでした</p>';
            return;
        }
        const { data: r, error } = await supabaseClient
            .from('reports').select(COLUMNS + ',front_comment').eq('id', id).maybeSingle();
        if (error || !r) {
            if (error) console.error(error);
            $('article').innerHTML = '<p class="article-msg">記事が見つかりませんでした</p>';
            return;
        }
        const title = r.title || r.spot_name;
        document.title = `${title} | マチデル記事 | AMANEK machi FAVE`;
        const img = safe(r.image_url, /^https:\/\//i);
        const url = safe(r.url, /^https?:\/\//i);
        const body = SECTIONS.filter(([k]) => r[k]).map(([k, label]) =>
            `<section class="article-section"><h2>${label}</h2><p>${esc(r[k])}</p></section>`).join('');
        $('article').innerHTML = `
            ${img ? `<img class="article-hero" src="${esc(img)}" alt="${esc(title)}" />` : ''}
            <div class="article-meta">${esc((r.visit_date || '').replace(/-/g, '.'))} ・ ${esc(r.facility)} スタッフのおすすめ</div>
            <h1 class="article-h1">${esc(title)}</h1>
            ${r.title ? `<div class="article-spot">📍 ${esc(r.spot_name)}</div>` : ''}
            ${r.summary ? `<p class="article-lead">${esc(r.summary)}</p>` : ''}
            ${body}
            ${r.front_comment ? `<div class="article-front"><b>フロントスタッフからひとこと</b>${esc(r.front_comment)}</div>` : ''}
            ${url ? `<a class="article-link" href="${esc(url)}" target="_blank" rel="noopener">📍 地図・公式サイトを見る</a>` : ''}
            ${r.card_id ? `<a class="article-link" style="margin-left:8px;background:#fff;color:var(--primary);border:1px solid var(--primary);" href="index.html?card=${encodeURIComponent(r.card_id)}">🃏 machicaカードを見る</a>` : ''}
        `;
    }

    document.addEventListener('DOMContentLoaded', () => {
        $('hamburgerBtn').addEventListener('click', () => $('mobileNav').classList.toggle('open'));
        load();
    });
})();
