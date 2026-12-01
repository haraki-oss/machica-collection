/**
 * 公開サイト - マチデル記事一覧
 * reports テーブルの is_published = true の行だけが RLS で返る。
 * お客様向けのため、訪問者名・選んだ理由などの社内向け項目は取得しない。
 */
const ARTICLE_PUBLIC_COLUMNS = 'id,facility,spot_name,title,image_url,visit_date,url,summary,ordered,highlights,findings,recommended_for,tips,interaction,front_comment';

(function () {
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const safeImg = (u) => /^https:\/\//i.test(u || '') ? u : '';
    const fmtDate = (d) => d ? d.replace(/-/g, '.') : '';
    let articles = [];
    const $ = (id) => document.getElementById(id);

    function render() {
        const fac = $('facilitySelect').value;
        const q = $('reportSearch').value.trim().toLowerCase();
        const rows = articles.filter(r => {
            if (fac && r.facility !== fac) return false;
            if (!q) return true;
            return [r.title, r.spot_name, r.summary, r.front_comment, r.recommended_for, r.ordered]
                .some(v => (v || '').toLowerCase().includes(q));
        });
        $('reportsCount').textContent = `${rows.length}件の記事`;
        if (!rows.length) {
            $('reportList').innerHTML = '<p class="reports-empty">該当する記事はありません</p>';
            return;
        }
        $('reportList').innerHTML = rows.map(r => {
            const img = safeImg(r.image_url);
            return `
            <a class="article-card" href="article.html?id=${encodeURIComponent(r.id)}">
                <div class="article-thumb">
                    ${img ? `<img src="${esc(img)}" alt="${esc(r.title || r.spot_name)}" loading="lazy" />` : '<span class="no-img">📍</span>'}
                </div>
                <div class="article-info">
                    <div class="article-meta">${esc(fmtDate(r.visit_date))} ・ ${esc(r.facility)}</div>
                    <div class="article-title">${esc(r.title || r.spot_name)}</div>
                    ${r.summary ? `<div class="article-summary">${esc(r.summary)}</div>` : ''}
                    ${r.title ? `<div class="article-spot">📍 ${esc(r.spot_name)}</div>` : ''}
                </div>
            </a>`;
        }).join('');
    }

    async function load() {
        const { data, error } = await supabaseClient
            .from('reports')
            .select(ARTICLE_PUBLIC_COLUMNS)
            .order('visit_date', { ascending: false })
            .order('id', { ascending: false });
        if (error) {
            console.error(error);
            $('reportList').innerHTML = '<p class="reports-empty">記事を読み込めませんでした</p>';
            return;
        }
        articles = data || [];
        const facilities = [...new Set(articles.map(r => r.facility).filter(Boolean))];
        $('facilitySelect').innerHTML = '<option value="">すべての施設</option>' +
            facilities.map(f => `<option value="${esc(f)}">${esc(f)}</option>`).join('');
        const p = new URLSearchParams(location.search).get('facility');
        if (p && facilities.includes(p)) $('facilitySelect').value = p;
        render();
    }

    document.addEventListener('DOMContentLoaded', () => {
        $('facilitySelect').addEventListener('change', render);
        $('reportSearch').addEventListener('input', render);
        $('hamburgerBtn').addEventListener('click', () => $('mobileNav').classList.toggle('open'));
        load();
    });
})();
