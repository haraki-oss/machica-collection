// 公開サイトアクセス時に管理画面のセッションをリセットし、毎回パスワードを求めるようにする
sessionStorage.removeItem('machica_admin_logged_in');

// Supabase が停止・遅延していても地図だけは表示できるよう、DB 呼び出しにタイムアウトを付ける
function withTimeout(promise, ms = 6000) {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
    ]);
}

document.addEventListener('DOMContentLoaded', async () => {
    // モバイルメニューのトグル（index.htmlと同様）
    const hamburgerBtn = document.getElementById('hamburgerBtn');
    const mobileNav = document.getElementById('mobileNav');
    if (hamburgerBtn && mobileNav) {
        hamburgerBtn.addEventListener('click', () => {
            mobileNav.classList.toggle('open');
        });
    }

    // データの読み込み
    await loadCardsOnMap();
});

// カテゴリ一覧から id をキーにしたマップを作る（slug 重複排除済み）
async function getCategoryMapById() {
    let customCats = [];
    let deletedIds = [];
    try {
        if (typeof machicaDB !== 'undefined') {
            customCats = await withTimeout(machicaDB.getAll('categories'));
            const settings = await withTimeout(machicaDB.getAll('settings'));
            deletedIds = settings.find(s => s.id === 'deleted_category_ids')?.value || [];
        }
    } catch (e) { /* noop */ }

    const defaults = (typeof CATEGORIES_DATA !== 'undefined' ? CATEGORIES_DATA : [])
        .filter(c => !deletedIds.includes(c.id));

    // slug ベースで重複排除（カスタム優先）
    const seen = new Set();
    const dedupedCustom = customCats.filter(c => {
        const k = c.slug || `id:${c.id}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
    });
    const customSlugs = new Set(dedupedCustom.map(c => c.slug).filter(Boolean));
    const customIds = new Set(dedupedCustom.map(c => c.id));
    const merged = [
        ...defaults.filter(c => !customSlugs.has(c.slug) && !customIds.has(c.id)),
        ...dedupedCustom,
    ];

    const map = new Map();
    merged.forEach(c => map.set(c.id, c));
    return map;
}

function buildMarkerHtml(cat) {
    const inner = cat?.icon_url
        ? `<img src="${cat.icon_url}" alt="${cat.name || ''}" />`
        : `<span class="amk-marker-emoji">${cat?.emoji || '📍'}</span>`;
    return `
        <div class="amk-marker">
            <div class="amk-marker-pin">${inner}</div>
            <div class="amk-marker-tail"></div>
        </div>
    `;
}

// エリア選択バー：ボタンを押すとその地域へズーム
const MAP_REGIONS = [
    { name: '全国',   center: [37.5, 137.5], zoom: 5 },
    { name: '北海道', bounds: [[41.3, 139.3], [45.6, 145.9]] },
    { name: '東北',   bounds: [[36.8, 139.0], [41.6, 142.1]] },
    { name: '関東',   bounds: [[35.4, 139.4], [35.85, 139.95]] },
    { name: '北陸',   bounds: [[36.3, 136.4], [36.8, 136.9]] },
    { name: '中部',   bounds: [[35.9, 136.9], [36.4, 137.6]] },
    { name: '関西',   bounds: [[34.55, 135.3], [35.15, 135.9]] },
    { name: '九州',   bounds: [[32.6, 130.5], [33.5, 131.7]] },
];
function addRegionBar(map) {
    const style = document.createElement('style');
    style.textContent = `
    .region-bar { position: absolute; top: 72px; left: 50%; transform: translateX(-50%); z-index: 1000;
        display: flex; gap: 6px; padding: 6px; max-width: calc(100% - 32px); overflow-x: auto;
        background: rgba(255,255,255,.92); border-radius: 999px; box-shadow: 0 4px 16px rgba(30,27,25,.12);
        -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); scrollbar-width: none; }
    .region-bar::-webkit-scrollbar { display: none; }
    .region-btn { flex: 0 0 auto; border: 0; background: transparent; padding: 7px 14px; border-radius: 999px;
        font-size: .82rem; color: #5A5854; cursor: pointer; font-family: inherit; transition: background .2s, color .2s; }
    .region-btn:hover { background: #F4F4F2; }
    .region-btn.active { background: #1E1B19; color: #fff; }`;
    document.head.appendChild(style);
    const bar = document.createElement('div');
    bar.className = 'region-bar';
    bar.innerHTML = MAP_REGIONS.map((r, i) =>
        `<button class="region-btn${i === 0 ? ' active' : ''}" data-i="${i}">${r.name}</button>`).join('');
    L.DomEvent.disableClickPropagation(bar);
    L.DomEvent.disableScrollPropagation(bar);
    document.body.appendChild(bar);
    bar.addEventListener('click', (e) => {
        const btn = e.target.closest('.region-btn');
        if (!btn) return;
        bar.querySelectorAll('.region-btn').forEach(b => b.classList.toggle('active', b === btn));
        const r = MAP_REGIONS[+btn.dataset.i];
        if (r.bounds) map.flyToBounds(r.bounds, { duration: 0.8, padding: [20, 20] });
        else map.flyTo(r.center, r.zoom, { duration: 0.8 });
    });
}

async function loadCardsOnMap() {
    // Leaflet 初期化（ズームコントロールは右下に再配置）
    // 表示範囲を日本周辺に限定（海外のスポットは現状なし）
    const JAPAN_BOUNDS = L.latLngBounds([20.0, 120.0], [50.0, 156.0]);
    const map = L.map('map', {
        zoomControl: false,
        attributionControl: true,
        maxBounds: JAPAN_BOUNDS,
        maxBoundsViscosity: 1.0,
        minZoom: 5,
    }).setView([37.5, 137.5], 5);

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    addRegionBar(map);

    // OpenStreetMap 標準タイル（CARTO は API キー必須になったため切り替え）
    // モノトーンの見た目は map.html の CSS (.machica-tiles) でグレースケール化して維持
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        className: 'machica-tiles',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    // migration check (just in case)
    if (typeof migrateLocalStorageToIndexedDB === 'function') {
        try { await withTimeout(migrateLocalStorageToIndexedDB()); } catch (e) { console.warn('migration skipped', e); }
    }

    // IndexedDB（実体は Supabase）からカスタムカードと設定情報を取得
    let customCards = [];
    let deletedIds = [];
    try {
        if (typeof machicaDB !== 'undefined') {
            customCards = await withTimeout(machicaDB.getAll('cards'));
            const settings = await withTimeout(machicaDB.getAll('settings'));
            deletedIds = settings.find(s => s.id === 'deleted_card_ids')?.value || [];
        }
    } catch (e) {
        console.warn('DB load failed, using mock only.', e);
    }

    // モックデータから削除済みを除外
    const mocks = (typeof CARDS_DATA !== 'undefined' ? CARDS_DATA : [])
        .filter(c => !deletedIds.includes(c.id));
    // 同じ id のカードがあればカスタム（Supabase 側）を優先（モックの古いマーカーが残らないように）
    const customIds = new Set(customCards.map(c => c.id));
    const cards = [
        ...customCards,
        ...mocks.filter(m => !customIds.has(m.id)),
    ];

    // カテゴリ参照
    const catMap = await getCategoryMapById();

    const bounds = L.latLngBounds();
    let markerCount = 0;

    cards.forEach(card => {
        const lat = card.lat || card.latitude;
        const lng = card.lng || card.longitude;
        if (!lat || !lng) return;

        const cat = catMap.get(card.category_id);

        // カスタム divIcon
        const icon = L.divIcon({
            className: 'amk-marker-wrap',
            html: buildMarkerHtml(cat),
            iconSize: [44, 54],
            iconAnchor: [22, 54],   // ピン先端を緯度経度に合わせる
            popupAnchor: [0, -48],
        });

        const marker = L.marker([lat, lng], { icon, riseOnHover: true }).addTo(map);

        // ポップアップ（画像なしのコンパクト版）
        const safeArea = card.area || 'AREA';
        const safeTitle = (card.title || '').replace(/"/g, '&quot;');
        const popupHtml = `
            <a class="popup-card" href="index.html?card=${card.id}">
                <div class="popup-info">
                    <p class="popup-area">${safeArea}</p>
                    <h3 class="popup-title">${safeTitle}</h3>
                    <span class="popup-btn">詳細を見る</span>
                </div>
            </a>
        `;

        marker.bindPopup(popupHtml, { closeButton: true, autoPan: true, maxWidth: 260 });

        // ── ホバーでポップアップを開く ─────────────
        // マーカー or ポップアップ自身からカーソルが離れた時のみ閉じるよう、
        // 短いディレイを入れて「マーカーからポップアップへの移動」を許容する
        let closeTimer = null;
        marker.on('mouseover', () => {
            if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
            marker.openPopup();
        });
        marker.on('mouseout', () => {
            closeTimer = setTimeout(() => marker.closePopup(), 180);
        });
        marker.on('popupopen', (e) => {
            const el = e.popup.getElement();
            if (!el) return;
            el.addEventListener('mouseenter', () => {
                if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
            });
            el.addEventListener('mouseleave', () => {
                closeTimer = setTimeout(() => marker.closePopup(), 180);
            });
        });

        bounds.extend([lat, lng]);
        markerCount++;
    });

    if (markerCount > 0) {
        map.fitBounds(bounds, { padding: [60, 60], maxZoom: 14 });
    }
}
