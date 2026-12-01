/**
 * カード詳細モーダルに「このスポットのマチデル記事」を表示する
 * - モーダルが開いたら URL の ?card=ID を読み、reports.card_id が一致する公開記事を取得
 * - 記事をタップすると article.html?id=... へ
 */
(function () {
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const css = `
    .modal-reports { margin: 20px 0 8px; }
    .modal-reports-list { display: flex; flex-direction: column; gap: 10px; margin-top: 8px; }
    .modal-report-item { display: flex; gap: 12px; align-items: center; text-decoration: none; color: inherit;
        padding: 10px; border: 1px solid var(--border, #E5E4E1); border-radius: 12px; background: var(--bg-white, #fff);
        transition: box-shadow .2s, transform .2s; }
    .modal-report-item:hover { box-shadow: 0 4px 16px rgba(30,27,25,.08); transform: translateY(-1px); }
    .modal-report-thumb { width: 64px; height: 64px; flex: 0 0 64px; border-radius: 8px; object-fit: cover; background: var(--bg-soft, #F4F4F2);
        display: flex; align-items: center; justify-content: center; font-size: 1.3rem; }
    .modal-report-meta { font-size: .7rem; color: var(--text-muted, #A1A3A0); }
    .modal-report-text { font-size: .85rem; line-height: 1.5; color: var(--text-secondary, #5A5854);
        display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }`;
    const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);

    let lastId = null;

    async function load(cardId) {
        const box = document.getElementById('modalReports');
        if (!box || typeof supabaseClient === 'undefined') return;
        box.style.display = 'none'; box.innerHTML = '';
        const { data, error } = await supabaseClient
            .from('reports')
            .select('id,facility,visit_date,summary,image_url')
            .eq('card_id', String(cardId))
            .order('visit_date', { ascending: false });
        if (error || !data || !data.length || lastId !== cardId) return;
        box.innerHTML = `<h4 class="modal-section-title">マチデル記事（${data.length}件）</h4>
            <div class="modal-reports-list">${data.map(r => `
                <a class="modal-report-item" href="article.html?id=${encodeURIComponent(r.id)}">
                    ${/^https:\/\//.test(r.image_url || '') ? `<img class="modal-report-thumb" src="${esc(r.image_url)}" alt="" loading="lazy" />` : '<span class="modal-report-thumb">📝</span>'}
                    <span>
                        <span class="modal-report-meta">${esc((r.visit_date || '').replace(/-/g, '.'))} ・ ${esc(r.facility)}</span>
                        <span class="modal-report-text">${esc(r.summary || 'スタッフの訪問レポート')}</span>
                    </span>
                </a>`).join('')}</div>`;
        box.style.display = 'block';
    }

    function check() {
        const overlay = document.getElementById('modalOverlay');
        const open = overlay && overlay.classList.contains('open');
        const id = new URLSearchParams(location.search).get('card');
        if (open && id && id !== lastId) { lastId = id; load(id); }
        if (!open) lastId = null;
    }

    document.addEventListener('DOMContentLoaded', () => {
        const overlay = document.getElementById('modalOverlay');
        if (overlay) new MutationObserver(check).observe(overlay, { attributes: true, attributeFilter: ['class'] });
        window.addEventListener('popstate', () => setTimeout(check, 50));
        setInterval(check, 800); // URL 変化の取りこぼし防止
    });
})();
