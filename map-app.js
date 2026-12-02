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

// エリア選択バー：地方ボタン → その下に都道府県ボタン。押すとその範囲へズーム
const P = (name, s, w, n, e) => ({ name, bounds: [[s, w], [n, e]] });
const MAP_REGIONS = [
    { name: '全国', center: [37.5, 137.5], zoom: 5, prefs: [] },
    { name: '北海道', bounds: [[41.3, 139.3], [45.6, 145.9]], prefs: [
        P('旭川・上川', 43.55, 142.1, 43.85, 143.1), P('札幌', 42.95, 141.2, 43.15, 141.5), P('函館', 41.7, 140.6, 41.9, 140.9) ] },
    { name: '東北', bounds: [[36.8, 139.0], [41.6, 142.1]], prefs: [
        P('青森', 40.2, 139.9, 41.6, 141.7), P('岩手', 38.7, 140.6, 40.5, 142.1), P('宮城', 37.8, 140.3, 39.0, 141.7),
        P('秋田', 38.9, 139.7, 40.5, 140.9), P('山形', 37.7, 139.5, 39.2, 140.7), P('福島', 36.8, 139.2, 37.98, 141.1) ] },
    { name: '関東', bounds: [[35.4, 139.4], [35.85, 139.95]], prefs: [
        P('東京', 35.5, 139.55, 35.82, 139.92), P('神奈川', 35.13, 138.9, 35.67, 139.8), P('千葉', 34.9, 139.75, 36.1, 140.9),
        P('埼玉', 35.75, 138.7, 36.3, 139.9), P('茨城', 35.73, 139.7, 36.95, 140.85), P('栃木', 36.2, 139.3, 37.15, 140.3), P('群馬', 35.98, 138.4, 37.06, 139.7) ] },
    { name: '北陸', bounds: [[36.3, 136.4], [36.8, 136.9]], prefs: [
        P('石川', 36.06, 136.24, 37.86, 137.37), P('金沢', 36.52, 136.6, 36.6, 136.7), P('富山', 36.27, 136.77, 36.98, 137.76),
        P('福井', 35.34, 135.45, 36.3, 136.83), P('新潟', 36.74, 137.62, 38.55, 139.9) ] },
    { name: '中部', bounds: [[35.9, 136.9], [36.4, 137.6]], prefs: [
        P('岐阜', 35.13, 136.27, 36.47, 137.65), P('高山', 36.1, 137.2, 36.2, 137.3), P('長野', 35.2, 137.32, 37.03, 138.74),
        P('山梨', 35.17, 138.18, 35.97, 139.13), P('静岡', 34.57, 137.47, 35.65, 139.18), P('愛知', 34.57, 136.67, 35.43, 137.84) ] },
    { name: '関西', bounds: [[34.55, 135.3], [35.15, 135.9]], prefs: [
        P('京都', 34.87, 135.63, 35.1, 135.85), P('大阪', 34.6, 135.4, 34.75, 135.6), P('兵庫', 34.15, 134.25, 35.68, 135.47),
        P('奈良', 33.86, 135.54, 34.78, 136.23), P('滋賀', 34.79, 135.76, 35.7, 136.45), P('和歌山', 33.43, 135.0, 34.38, 136.0) ] },
    { name: '九州', bounds: [[32.6, 130.5], [33.5, 131.7]], prefs: [
        P('福岡', 33.0, 130.0, 33.96, 131.2), P('佐賀', 32.95, 129.75, 33.62, 130.55), P('長崎', 32.57, 128.6, 34.73, 130.4),
        P('熊本', 32.75, 130.65, 32.85, 130.78), P('大分', 33.25, 131.45, 33.33, 131.53), P('宮崎', 31.35, 130.7, 32.84, 131.89), P('鹿児島', 30.98, 129.8, 32.3, 131.2) ] },
];
function addRegionBar(map) {
    const style = document.createElement('style');
    style.textContent = `
    .region-wrap { position: absolute; top: 72px; left: 50%; transform: translateX(-50%); z-index: 1000;
        display: flex; flex-direction: column; align-items: center; gap: 8px; max-width: calc(100% - 32px); }
    .region-bar { display: flex; gap: 6px; padding: 6px; max-width: 100%; overflow-x: auto;
        background: rgba(255,255,255,.92); border-radius: 999px; box-shadow: 0 4px 16px rgba(30,27,25,.12);
        -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); scrollbar-width: none; }
    .region-bar::-webkit-scrollbar { display: none; }
    .region-bar.sub { padding: 4px; }
    .region-bar.sub:empty { display: none; }
    .region-btn { flex: 0 0 auto; border: 0; background: transparent; padding: 7px 14px; border-radius: 999px;
        font-size: .82rem; color: #5A5854; cursor: pointer; font-family: inherit; transition: background .2s, color .2s; }
    .region-bar.sub .region-btn { padding: 5px 12px; font-size: .76rem; }
    .region-btn:hover { background: #F4F4F2; }
    .region-btn.active { background: #1E1B19; color: #fff; }`;
    document.head.appendChild(style);
    const wrap = document.createElement('div');
    wrap.className = 'region-wrap';
    wrap.innerHTML = '<div class="region-bar main"></div><div class="region-bar sub"></div>';
    const main = wrap.querySelector('.main'), sub = wrap.querySelector('.sub');
    main.innerHTML = MAP_REGIONS.map((r, i) =>
        `<button class="region-btn${i === 0 ? ' active' : ''}" data-i="${i}">${r.name}</button>`).join('');
    L.DomEvent.disableClickPropagation(wrap);
    L.DomEvent.disableScrollPropagation(wrap);
    document.body.appendChild(wrap);
    const go = (r) => r.bounds ? map.flyToBounds(r.bounds, { duration: 0.8, padding: [20, 20] })
                               : map.flyTo(r.center, r.zoom, { duration: 0.8 });
    let region = MAP_REGIONS[0];
    main.addEventListener('click', (e) => {
        const btn = e.target.closest('.region-btn');
        if (!btn) return;
        main.querySelectorAll('.region-btn').forEach(b => b.classList.toggle('active', b === btn));
        region = MAP_REGIONS[+btn.dataset.i];
        sub.innerHTML = region.prefs.map((p, j) => `<button class="region-btn" data-j="${j}">${p.name}</button>`).join('');
        go(region);
    });
    sub.addEventListener('click', (e) => {
        const btn = e.target.closest('.region-btn');
        if (!btn) return;
        sub.querySelectorAll('.region-btn').forEach(b => b.classList.toggle('active', b === btn));
        go(region.prefs[+btn.dataset.j]);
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
