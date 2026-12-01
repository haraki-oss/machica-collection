/**
 * machica Admin - マチデルレポート管理
 * Supabase の reports テーブルを直接操作する（RLS で管理者のみ書き込み可）
 */
const REPORT_TEXT_FIELDS = ['summary', 'reason', 'ordered', 'highlights', 'findings',
    'recommended_for', 'tips', 'interaction', 'front_comment'];
const REPORT_BASIC_FIELDS = ['facility', 'visitor_name', 'spot_name', 'title', 'visit_date', 'url', 'card_id'];

let allReports = [];
let cardOptions = [];
let editingId = null;
let deletingId = null;
let currentImage = null; // 既存URL または 新規選択した dataURL

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function loadReports() {
    const { data, error } = await supabaseClient
        .from('reports').select('*')
        .order('visit_date', { ascending: false })
        .order('id', { ascending: false });
    if (error) {
        console.error(error);
        $('reportTbody').innerHTML = `<tr><td colspan="6" style="color:var(--danger);">読み込みに失敗しました: ${esc(error.message)}</td></tr>`;
        return;
    }
    allReports = data || [];
    renderTable();
}

async function loadCards() {
    const { data } = await supabaseClient.from('cards').select('id,title').order('title');
    cardOptions = data || [];
    $('f_card_id').innerHTML = '<option value="">なし</option>' +
        cardOptions.map(c => `<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('');
}

function filtered() {
    const fac = $('filterFacility').value;
    const q = $('filterText').value.trim().toLowerCase();
    return allReports.filter(r => {
        if (fac && r.facility !== fac) return false;
        if (!q) return true;
        return [r.spot_name, r.visitor_name, r.summary, r.front_comment]
            .some(v => (v || '').toLowerCase().includes(q));
    });
}

function renderTable() {
    const rows = filtered();
    $('reportCount').textContent = rows.length;
    $('reportTbody').innerHTML = rows.length ? rows.map(r => `
        <tr>
            <td>${esc(r.visit_date)}</td>
            <td><strong>${esc(r.spot_name)}</strong></td>
            <td>${esc(r.facility)}</td>
            <td>${esc(r.visitor_name)}</td>
            <td>${r.is_published ? '✅' : '—'}</td>
            <td>
                <div style="display:flex;gap:6px;">
                    <button class="action-btn" onclick="openEdit(${r.id})">編集</button>
                    <button class="action-btn danger" onclick="confirmDelete(${r.id})">削除</button>
                </div>
            </td>
        </tr>`).join('')
        : '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:32px;">レポートはまだありません</td></tr>';
}

function openModal(report) {
    editingId = report ? report.id : null;
    $('reportModalTitle').textContent = report ? 'レポートの編集' : '新規レポート';
    [...REPORT_BASIC_FIELDS, ...REPORT_TEXT_FIELDS].forEach(k => {
        $('f_' + k).value = report ? (report[k] ?? '') : '';
    });
    if (!report) $('f_visit_date').value = new Date().toISOString().slice(0, 10);
    $('f_is_published').checked = report ? !!report.is_published : true;
    $('f_image').value = '';
    setImage(report ? report.image_url : null);
    $('reportModal').classList.add('active');
}
function closeModal() { $('reportModal').classList.remove('active'); }

function setImage(src) {
    currentImage = src || null;
    $('imagePreview').src = currentImage || '';
    $('imagePreviewWrap').style.display = currentImage ? 'flex' : 'none';
}

function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = reject;
        r.readAsDataURL(file);
    });
}

window.openEdit = (id) => openModal(allReports.find(r => r.id === id));

async function saveReport() {
    const form = $('reportForm');
    if (!form.reportValidity()) return;
    const payload = {};
    [...REPORT_BASIC_FIELDS, ...REPORT_TEXT_FIELDS].forEach(k => {
        const v = $('f_' + k).value.trim();
        payload[k] = v === '' ? null : v;
    });
    payload.is_published = $('f_is_published').checked;

    const btn = $('reportSaveBtn');
    btn.disabled = true;
    try {
        payload.image_url = currentImage ? await machicaDB.uploadImageIfBase64(currentImage) : null;
    } catch (e) {
        btn.disabled = false;
        return; // uploadImageIfBase64 がエラー表示済み
    }
    const q = editingId
        ? supabaseClient.from('reports').update(payload).eq('id', editingId)
        : supabaseClient.from('reports').insert(payload);
    const { error } = await q;
    btn.disabled = false;
    if (error) { alert('保存に失敗しました: ' + error.message); return; }
    closeModal();
    loadReports();
}

window.confirmDelete = (id) => {
    const r = allReports.find(x => x.id === id);
    deletingId = id;
    $('deleteConfirmText').textContent = `「${r?.spot_name}」（${r?.visit_date} / ${r?.visitor_name}）を削除しますか？元に戻せません。`;
    $('deleteModal').classList.add('active');
};

async function doDelete() {
    const { error } = await supabaseClient.from('reports').delete().eq('id', deletingId);
    $('deleteModal').classList.remove('active');
    if (error) { alert('削除に失敗しました: ' + error.message); return; }
    loadReports();
}

function exportCsv() {
    const cols = ['visit_date', ...REPORT_BASIC_FIELDS.filter(k => k !== 'visit_date'), ...REPORT_TEXT_FIELDS, 'is_published'];
    const head = ['訪問日', '所属施設', '訪問者名', 'スポット名', '記事タイトル', 'URL', 'カードID', 'ひとことで紹介', '選んだ理由',
        '注文・体験内容', '特によかったこと', '気づいたこと', 'こんな方におすすめ', '伝えたいこと', 'やりとり', 'フロントの一言', '公開'];
    const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [head.map(cell).join(','), ...filtered().map(r => cols.map(c => cell(r[c])).join(','))];
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `machidel_reports_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
}

document.addEventListener('DOMContentLoaded', () => {
    $('newReportBtn').addEventListener('click', () => openModal(null));
    $('reportCancelBtn').addEventListener('click', closeModal);
    $('reportSaveBtn').addEventListener('click', saveReport);
    $('deleteCancelBtn').addEventListener('click', () => $('deleteModal').classList.remove('active'));
    $('deleteConfirmBtn').addEventListener('click', doDelete);
    $('filterFacility').addEventListener('change', renderTable);
    $('filterText').addEventListener('input', renderTable);
    $('csvBtn').addEventListener('click', exportCsv);
    $('f_image').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const raw = await readFileAsDataUrl(file);
        setImage(await ImageUtils.compress(raw, 1200, 0.75));
    });
    $('imageRemoveBtn').addEventListener('click', () => { $('f_image').value = ''; setImage(null); });
    loadCards();
    loadReports();
});
