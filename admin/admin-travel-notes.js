/**
 * machica Admin - 旅ノート管理（travel_note_pages を1ページずつ編集）
 */
const TN_BASE = SUPABASE_URL + '/storage/v1/object/public/images/travel-notes/';
const TN_SHEETS = [TN_BASE + 'illustrations.png', TN_BASE + 'more-illustrations.png'];
const TN_FACILITY_SHEETS = { '旭川': [TN_BASE + 'hokkaido-illustrations.png', TN_BASE + 'hokkaido-more-illustrations.png'] };
const tnSheets = (f) => TN_FACILITY_SHEETS[f] || TN_SHEETS;

let rows = [];
let editing = null;      // 編集中の行（新規は null）
let deletingId = null;
let newImage = null;     // 新しく選んだ原本（dataURL）

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function load() {
    const { data, error } = await supabaseClient.from('travel_note_pages').select('*')
        .order('facility').order('sort_order');
    if (error) {
        $('tbody').innerHTML = `<tr><td colspan="7" style="color:var(--danger);">読み込みに失敗しました: ${esc(error.message)}</td></tr>`;
        return;
    }
    rows = data || [];
    const facilities = [...new Set(rows.map(r => r.facility))];
    const cur = $('filterFacility').value;
    $('filterFacility').innerHTML = '<option value="">すべて</option>' + facilities.map(f => `<option${f === cur ? ' selected' : ''}>${esc(f)}</option>`).join('');
    // 施設の候補（既存ページの施設＋全施設）。入力欄で選ぶか、新しい名前をそのまま入力
    const PRESET = ['金沢', '銀座', '浅草', '浅草桜橋', '蒲田', '新宿', '京都', '大阪なんば', '飛騨高山', '旭川', '別府', '熊本'];
    $('facilityList').innerHTML = [...new Set([...facilities, ...PRESET])].map(f => `<option value="${esc(f)}">`).join('');
    render();
}

function filtered() {
    const fac = $('filterFacility').value, q = $('filterText').value.trim().toLowerCase();
    return rows.filter(r => (!fac || r.facility === fac) &&
        (!q || [r.q, r.en, ...(r.answers || []).map(a => a.t)].some(v => (v || '').toLowerCase().includes(q))));
}

function render() {
    const list = filtered();
    $('count').textContent = list.length;
    $('tbody').innerHTML = list.length ? list.map(r => `
        <tr>
            <td>${r.sort_order}</td>
            <td>${r.image_url ? `<img class="tn-thumb" src="${esc(r.image_url)}" alt="" loading="lazy">` : '<span class="tn-sub">なし</span>'}</td>
            <td><div class="tn-q">${esc(r.q)}</div><div class="tn-sub">${esc(r.en || '')}</div></td>
            <td>${esc(r.facility)}</td>
            <td>${(r.answers || []).length}</td>
            <td>${r.is_published ? '✅' : '—'}</td>
            <td>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <span class="tn-order">
                        <button class="action-btn" title="上へ" onclick="move('${esc(r.id)}',-1)">↑</button>
                        <button class="action-btn" title="下へ" onclick="move('${esc(r.id)}',1)">↓</button>
                    </span>
                    <button class="action-btn" onclick="openEdit('${esc(r.id)}')">編集</button>
                    <button class="action-btn danger" onclick="confirmDelete('${esc(r.id)}')">削除</button>
                </div>
            </td>
        </tr>`).join('')
        : '<tr><td colspan="7" style="text-align:center;color:var(--text-muted);padding:32px;">ページはまだありません</td></tr>';
}

// 回答 ⇔ テキストエリア（1行1件、改行は \n、末尾 #番号 でイラスト）
function answersToText(answers) {
    return (answers || []).map(a => a.t.replace(/\n/g, '\\n') + (Number.isInteger(a.art) ? ` #${a.art}` : '')).join('\n');
}
function textToAnswers(text, prev) {
    const byText = new Map((prev || []).map(a => [a.t, a]));
    return text.split('\n').map(l => l.trim()).filter(Boolean).map(line => {
        let art = null;
        const m = line.match(/\s#(\d{1,2})$/);
        if (m && +m[1] <= 11) { art = +m[1]; line = line.slice(0, m.index).trim(); }
        const t = line.replace(/\\n/g, '\n');
        const old = byText.get(t);
        return { t, art, crop: old && old.crop ? old.crop : null };
    });
}

function buildSceneryPicker(selected) {
    const sel = new Set(selected || []);
    $('sceneryPicker').innerHTML = Array.from({ length: 12 }, (_, i) => {
        const tile = i % 6;
        return `<label class="${sel.has(i) ? 'on' : ''}" title="#${i}" style="background-image:url('${tnSheets($('f_facility').value.trim())[i >= 6 ? 1 : 0]}');background-position:${tile % 3 * 50}% ${Math.floor(tile / 3) * 100}%">
            <input type="checkbox" value="${i}" ${sel.has(i) ? 'checked' : ''}><span style="position:absolute;right:6px;bottom:4px;font-size:.75rem;background:#fff;padding:0 4px;border-radius:4px;">#${i}</span></label>`;
    }).join('');
    $('sceneryPicker').querySelectorAll('input').forEach(cb => cb.addEventListener('change', () => {
        const on = [...$('sceneryPicker').querySelectorAll('input:checked')];
        if (on.length > 6) { cb.checked = false; alert('背景イラストは6つまでです'); }
        cb.parentElement.classList.toggle('on', cb.checked);
    }));
}

function openModal(row) {
    editing = row || null;
    newImage = null;
    $('modalTitle').textContent = row ? 'ページの編集' : 'ページを追加';
    const fac = $('filterFacility').value || (rows[0] && rows[0].facility) || '金沢';
    $('f_facility').value = row ? row.facility : fac;
    $('f_id').value = row ? row.id : 'p' + Date.now().toString(36);
    $('f_sort_order').value = row ? row.sort_order : (Math.max(0, ...rows.filter(r => r.facility === fac).map(r => r.sort_order)) + 1);
    $('f_q').value = row ? row.q : '';
    $('f_en').value = row ? (row.en || '') : '';
    $('f_answers').value = row ? answersToText(row.answers) : '';
    $('f_is_published').checked = row ? !!row.is_published : true;
    $('f_image').value = '';
    setPreview(row ? row.image_url : null);
    buildSceneryPicker(row ? row.scenery : []);
    updateCount();
    $('editModal').classList.add('active');
}
function closeModal() { $('editModal').classList.remove('active'); }
function setPreview(src) {
    $('imagePreview').src = src || '';
    $('imagePreviewWrap').style.display = src ? 'block' : 'none';
}
function updateCount() {
    const n = $('f_answers').value.split('\n').filter(l => l.trim()).length;
    $('answerCount').textContent = `（${n}件）`;
}

window.openEdit = (id) => openModal(rows.find(r => r.id === id));

async function save() {
    if (!$('editForm').reportValidity()) return;
    const btn = $('saveBtn');
    btn.disabled = true;
    try {
        let image_url = editing ? editing.image_url : null;
        if (newImage) {
            const blob = await (await fetch(newImage)).blob();
            const ext = (blob.type.split('/')[1] || 'jpeg').replace('jpeg', 'jpg');
            const path = `travel-notes/${$('f_id').value}_${Date.now()}.${ext}`;
            const { error: upErr } = await supabaseClient.storage.from('images').upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: true });
            if (upErr) throw upErr;
            image_url = supabaseClient.storage.from('images').getPublicUrl(path).data.publicUrl;
        }
        const payload = {
            id: $('f_id').value,
            facility: $('f_facility').value.trim(),
            q: $('f_q').value.trim(),
            en: $('f_en').value.trim() || null,
            answers: textToAnswers($('f_answers').value, editing && editing.answers),
            scenery: [...$('sceneryPicker').querySelectorAll('input:checked')].map(cb => +cb.value),
            image_url,
            sort_order: parseInt($('f_sort_order').value, 10) || 0,
            is_published: $('f_is_published').checked,
        };
        const { error } = editing
            ? await supabaseClient.from('travel_note_pages').update(payload).eq('id', editing.id)
            : await supabaseClient.from('travel_note_pages').insert(payload);
        if (error) throw error;
        closeModal();
        await load();
    } catch (e) {
        alert('保存に失敗しました: ' + (e.message || e));
    } finally {
        btn.disabled = false;
    }
}

// 同じ施設の中で隣のページと順番を入れ替える
window.move = async (id, dir) => {
    const r = rows.find(x => x.id === id);
    const same = rows.filter(x => x.facility === r.facility).sort((a, b) => a.sort_order - b.sort_order);
    const i = same.indexOf(r), j = i + dir;
    if (j < 0 || j >= same.length) return;
    const other = same[j];
    same.forEach((x, k) => { x.sort_order = k + 1; });
    [r.sort_order, other.sort_order] = [other.sort_order, r.sort_order];
    await Promise.all(same.map(x => supabaseClient.from('travel_note_pages').update({ sort_order: x.sort_order }).eq('id', x.id)));
    await load();
};

window.confirmDelete = (id) => {
    const r = rows.find(x => x.id === id);
    deletingId = id;
    $('deleteText').textContent = `「${r.q}」（${r.facility}）のページを削除しますか？元に戻せません。`;
    $('deleteModal').classList.add('active');
};
async function doDelete() {
    const { error } = await supabaseClient.from('travel_note_pages').delete().eq('id', deletingId);
    $('deleteModal').classList.remove('active');
    if (error) { alert('削除に失敗しました: ' + error.message); return; }
    load();
}

document.addEventListener('DOMContentLoaded', () => {
    $('newBtn').addEventListener('click', () => openModal(null));
    $('cancelBtn').addEventListener('click', closeModal);
    $('saveBtn').addEventListener('click', save);
    $('deleteCancelBtn').addEventListener('click', () => $('deleteModal').classList.remove('active'));
    $('deleteConfirmBtn').addEventListener('click', doDelete);
    $('filterFacility').addEventListener('change', render);
    $('filterText').addEventListener('input', render);
    $('f_answers').addEventListener('input', updateCount);
    // 施設を変えたら背景イラストの候補もその施設用に切り替える
    $('f_facility').addEventListener('change', () => buildSceneryPicker([...$('sceneryPicker').querySelectorAll('input:checked')].map(cb => +cb.value)));
    $('f_image').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const raw = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(file); });
        newImage = await ImageUtils.compress(raw, 1800, 0.85);
        setPreview(newImage);
    });
    load();
});
