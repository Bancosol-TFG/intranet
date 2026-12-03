/* Turnos: calendario semanal por tienda, listado de tiendas, edición de turnos y avisos. */
window.Shifts = (() => {
  const { esc, icon, badge, btn, progress, empty, fmtDate, modal, toast, close, pageHead } = UI;
  const H = () => Views.helpers;
  const HOUR_FROM = 8, HOUR_TO = 22, HOUR_PX = 44;
  const ctx = { S: null, render: () => {} };
  const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const CALENDAR_VIEWS = [['week', 'Semana'], ['three-days', '3 días'], ['campaign', 'Días de campaña']];
  const toMinutes = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
  const minToStr = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const addDays = (date, n) => { const d = new Date(date + 'T12:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const weekOf = date => { const d = new Date(date + 'T12:00'), shift = (d.getDay() + 6) % 7; return Array.from({ length: 7 }, (_, i) => addDays(date, i - shift)); };
  const campaignDates = campaign => [...new Set([...campaign.days, ...campaign.exceptions.map(exception => exception.date)])].sort();
  const over = s => H().filled(s) - s.capacity;

  function assignmentIntervals(shift) {
    const start = toMinutes(shift.start), end = toMinutes(shift.end);
    const intervals = shift.assignments.map((assignment, index) => ({
      assignment,
      index,
      start: assignment.start && assignment.end ? toMinutes(assignment.start) : null,
      end: assignment.start && assignment.end ? toMinutes(assignment.end) : null,
    }));
    const missing = intervals.filter(interval => interval.start === null || interval.end === null);
    if (!missing.length) return intervals;
    if (missing.length === intervals.length) {
      intervals.forEach((interval, index) => {
        interval.start = start + Math.floor(((end - start) * index) / intervals.length);
        interval.end = start + Math.floor(((end - start) * (index + 1)) / intervals.length);
      });
      return intervals;
    }
    const used = intervals.filter(interval => interval.start !== null).sort((first, second) => first.start - second.start);
    const gaps = [];
    let cursor = start;
    used.forEach(interval => {
      if (interval.start > cursor) gaps.push({ start: cursor, end: interval.start });
      cursor = Math.max(cursor, interval.end);
    });
    if (cursor < end) gaps.push({ start: cursor, end });
    missing.forEach(interval => {
      gaps.sort((first, second) => (second.end - second.start) - (first.end - first.start));
      const gap = gaps.shift() || { start, end };
      interval.start = gap.start;
      interval.end = gap.end;
    });
    return intervals;
  }

  function leaderGroups(S) {
    return S.user.role === 'rtienda' ? H().scope.groups(S) : [];
  }

  function delegatedGroups(S, shift) {
    const groupIds = new Set(leaderGroups(S).map(group => group.id));
    const intervals = assignmentIntervals(shift);
    return shift.assignments.map((assignment, index) => ({ assignment, index }))
      .filter(item => item.assignment.kind === 'group' && item.assignment.delegateToLeader && groupIds.has(item.assignment.group))
      .map(item => ({ ...item, start: intervals[item.index].start, end: intervals[item.index].end }));
  }

  function memberIntervals(shift, parentIndex) {
    return shift.assignments.map((assignment, index) => ({ assignment, index }))
      .filter(item => item.assignment.kind === 'vol' && item.assignment.forGroup === shift.assignments[parentIndex]?.group && item.assignment.parentIndex === parentIndex)
      .map(item => ({ ...item, start: toMinutes(item.assignment.start), end: toMinutes(item.assignment.end) }))
      .sort((first, second) => first.start - second.start);
  }

  function calendarOpenRanges(S, shift) {
    if (S.user.role === 'admin') {
      const start = toMinutes(shift.start), end = toMinutes(shift.end);
      const occupied = assignmentIntervals(shift).filter(interval => !interval.assignment.forGroup).sort((first, second) => first.start - second.start);
      const available = [];
      let cursor = start;
      occupied.forEach(interval => {
        if (interval.start - cursor >= MIN_LEN) available.push({ start: cursor, end: interval.start });
        cursor = Math.max(cursor, interval.end);
      });
      if (end - cursor >= MIN_LEN) available.push({ start: cursor, end });
      return available;
    }
    if (S.user.role !== 'rtienda') return [{ start: toMinutes(shift.start), end: toMinutes(shift.end) }];
    return delegatedGroups(S, shift).map(({ start, end }) => ({ start, end }));
  }

  function availableRangeFor(S, shift, minute, excludedIndex = -1) {
    const windows = S.user.role === 'rtienda'
      ? delegatedGroups(S, shift).map(({ assignment, index, start, end }) => ({ assignment, index, start, end }))
      : [{ assignment: null, index: -1, start: toMinutes(shift.start), end: toMinutes(shift.end) }];
    const window = windows.find(item => minute >= item.start && minute < item.end);
    if (!window) return null;
    const occupied = S.user.role === 'rtienda'
      ? memberIntervals(shift, window.index).filter(item => item.index !== excludedIndex)
      : assignmentIntervals(shift).filter(item => item.index !== excludedIndex && !item.assignment.forGroup);
    if (occupied.some(interval => minute >= interval.start && minute < interval.end)) return null;
    const previous = occupied.filter(interval => interval.end <= minute).reduce((latest, interval) => Math.max(latest, interval.end), window.start);
    const next = occupied.filter(interval => interval.start > minute).reduce((earliest, interval) => Math.min(earliest, interval.start), window.end);
    return { start: previous, end: next, parentIndex: window.index >= 0 ? window.index : undefined };
  }

  function canEditCalendar(S, campaign, shifts) {
    if (campaign.status === 'Finalizada') return false;
    if (S.user.role === 'rtienda') return shifts.some(shift => delegatedGroups(S, shift).length > 0);
    return H().can(S, 'shifts.assign');
  }

  function adminAssignmentLabel(assignment) {
    if (assignment.kind === 'group') return H().asgText(assignment) || 'Grupo';
    const collaboratorId = assignment.kind === 'collab' ? assignment.collab : H().byId(DB.volunteers, assignment.vol)?.collab;
    return H().byId(DB.collabs, collaboratorId)?.name || 'Colaborador';
  }

  function storeCoverage(S, campaign, store) {
    const shifts = H().scope.shifts(S, campaign.id).filter(shift => shift.store === store.id);
    if (S.user.role === 'admin') return shifts.length && shifts.every(shift => H().coverage(shift) === 'Cubierto') ? 'Cubierta' : 'Por cubrir';
    const statuses = shifts.map(shift => H().coverage(shift));
    if (shifts.some(shift => over(shift) > 0)) return 'Sobrecupo';
    if (statuses.includes('Sin cubrir')) return 'Por cubrir';
    if (statuses.includes('Parcial')) return 'Parcial';
    return shifts.length ? 'Cubierta' : 'Sin turnos';
  }

  function storePickerRows(S) {
    const context = S.f.storePickerContext;
    if (!context) return [];
    const filters = S.f.storePicker || {};
    const search = (filters.q || '').trim().toLocaleLowerCase('es');
    return context.stores.filter(store => {
      const haystack = [store.name, store.code, store.address, H().chain(store.chain)?.name, H().loc(store.locality)?.name, H().zone(store.zone)?.name].join(' ').toLocaleLowerCase('es');
      const coverage = storeCoverage(S, context.campaign, store);
      return (!search || haystack.includes(search))
        && (!filters.chain || String(store.chain) === filters.chain)
        && (!filters.zone || String(store.zone || '') === filters.zone)
        && (!filters.locality || String(store.locality || '') === filters.locality)
        && (!filters.coverage || coverage === filters.coverage);
    });
  }

  function storePickerResults(S) {
    const rows = storePickerRows(S);
    const selected = String(S.f.store || '');
    const result = document.getElementById('store-picker-results');
    const count = document.getElementById('store-picker-count');
    if (!result || !count) return;
    count.textContent = `${rows.length} ${rows.length === 1 ? 'tienda' : 'tiendas'}`;
    result.innerHTML = rows.length ? rows.map(store => {
      const coverage = storeCoverage(S, S.f.storePickerContext.campaign, store);
      const tone = coverage === 'Por cubrir' ? 'danger' : coverage === 'Parcial' ? 'warn' : coverage === 'Sobrecupo' ? 'shift-over' : 'ok';
      return `<button type="button" class="store-picker-option ${selected === String(store.id) ? 'selected' : ''}" data-act="store-select" data-id="${store.id}" aria-pressed="${selected === String(store.id)}">
        <span class="store-picker-option-main"><b>${esc(store.name)}</b><span class="small muted">${esc(H().storeSub(store))} · ${esc(H().loc(store.locality)?.name || 'Localidad sin indicar')} · ${esc(H().zone(store.zone)?.name || 'Sin zona')}</span></span>
        <span class="store-picker-option-status">${badge(coverage, tone)}${selected === String(store.id) ? icon('check') : ''}</span>
      </button>`;
    }).join('') : '<p class="small muted store-picker-empty">No hay tiendas que coincidan con los filtros.</p>';
  }

  function storePickerModal(S, campaign, stores) {
    const chains = [...new Set(stores.map(store => store.chain).filter(Boolean))].map(id => H().chain(id));
    const zones = [...new Set(stores.map(store => store.zone).filter(Boolean))].map(id => H().zone(id));
    const localities = [...new Set(stores.map(store => store.locality).filter(Boolean))].map(id => H().loc(id));
    const coverageOptions = S.user.role === 'admin' ? ['Por cubrir', 'Cubierta'] : ['Por cubrir', 'Parcial', 'Cubierta', 'Sobrecupo'];
    S.f.storePicker = { q: '', chain: '', zone: '', locality: '', coverage: '' };
    S.f.storePickerContext = { campaign, stores };
    modal('Seleccionar tienda', `<div class="store-picker-filters">
      <label class="field"><span>Buscar por tienda, código o dirección</span><div class="input-icon">${icon('search')}<input class="input" type="search" placeholder="Ej. Mercadona, 2018…" data-store-picker-filter="q"></div></label>
      <label class="field"><span>Cadena</span><select class="input" data-store-picker-filter="chain"><option value="">Todas las cadenas</option>${chains.map(chain => `<option value="${chain.id}">${esc(chain.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Zona</span><select class="input" data-store-picker-filter="zone"><option value="">Todas las zonas</option>${zones.map(zone => `<option value="${zone.id}">${esc(zone.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Localidad</span><select class="input" data-store-picker-filter="locality"><option value="">Todas las localidades</option>${localities.map(locality => `<option value="${locality.id}">${esc(locality.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Cobertura</span><select class="input" data-store-picker-filter="coverage"><option value="">Todos los estados</option>${coverageOptions.map(option => `<option>${option}</option>`).join('')}</select></label>
    </div><div class="row small muted store-picker-count-row"><span>Tiendas con turnos en esta campaña</span><span class="spacer"></span><b id="store-picker-count"></b></div><div id="store-picker-results" class="store-picker-results"></div>`, btn('Cerrar', { act: 'close' }), 'lg');
    storePickerResults(S);
  }

  function calendarPeriods(dates, mode) {
    if (mode === 'campaign' || mode === 'list') return [dates];
    if (mode === 'week') return [...new Map(dates.map(date => {
      const week = weekOf(date);
      return [week[0], week];
    })).values()];
    const periods = [];
    for (const date of dates) {
      if (!periods.at(-1)?.includes(date)) periods.push([date, addDays(date, 1), addDays(date, 2)]);
    }
    return periods;
  }

  function periodLabel(days) {
    const options = { day: 'numeric', month: 'short' };
    return `${fmtDate(days[0], options)} – ${fmtDate(days.at(-1), options)}`;
  }

  function periodArrow(period, dates, direction) {
    const previous = direction === 'previous';
    const label = previous ? 'Anterior' : 'Siguiente';
    const date = period?.find(day => dates.includes(day));
    const description = period ? `${label}: ${periodLabel(period)}` : label;
    return `<button type="button" id="calendar-${direction}" class="btn icon sm" aria-label="${description}" title="${description}" ${date ? `data-act="calendar-step" data-date="${date}" data-direction="${direction}"` : 'disabled'}>${icon(previous ? 'back' : 'chev')}</button>`;
  }

  function calendarToolbar(mode, periods, days, dates) {
    const currentLabel = CALENDAR_VIEWS.find(([value]) => value === mode)[1];
    const currentPeriod = periods.indexOf(days);
    return `<div class="toolbar calendar-toolbar">
      <details class="calendar-view-picker">
        <summary class="btn sm" id="calendar-view-button" aria-label="Vista del calendario: ${currentLabel}">${icon('cal')}${currentLabel}<span class="calendar-view-arrow" aria-hidden="true">${icon('chev')}</span></summary>
        <div class="menu calendar-view-menu" role="group" aria-label="Vistas del calendario">${CALENDAR_VIEWS.map(([value, label]) => `<button type="button" aria-pressed="${mode === value}" data-act="calendar-view" data-view="${value}">${label}${mode === value ? icon('check') : ''}</button>`).join('')}</div>
      </details>
      ${periods.length > 1 ? `<div class="calendar-arrows" role="group" aria-label="Navegar entre periodos">${periodArrow(periods[currentPeriod - 1], dates, 'previous')}${periodArrow(periods[currentPeriod + 1], dates, 'next')}</div>` : ''}
    </div>`;
  }

  document.addEventListener('click', event => {
    const picker = document.querySelector('.calendar-view-picker[open]');
    if (picker && !picker.contains(event.target)) picker.open = false;
  }, true);

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const picker = event.target.closest?.('.calendar-view-picker[open]');
    if (!picker) return;
    picker.open = false;
    picker.querySelector('summary').focus();
    event.stopPropagation();
  });

  const recipients = (s, actorId) => { const st = H().byId(DB.stores, s.store), ids = new Set();
    s.assignments.forEach(a => { const collab = a.kind === 'group' ? H().byId(DB.groups, a.group)?.collab : a.kind === 'collab' ? a.collab : H().byId(DB.volunteers, a.vol)?.collab;
      if (a.kind === 'group') DB.users.filter(u => H().leadsGroup(u, H().byId(DB.groups, a.group))).forEach(u => ids.add(u.id));
      DB.users.filter(u => u.role === 'rcol' && u.collab === collab).forEach(u => ids.add(u.id)); });
    DB.zoneAssignments.filter(z => z.zone === st.zone && z.campaign === s.campaign).forEach(z => ids.add(z.user));
    ids.delete(actorId); return [...ids]; };
  const notify = (S, s, text, reason, extra = []) => { const to = new Set([...recipients(s, S.user.id), ...extra.filter(id => id !== S.user.id)]);
    to.forEach(id => DB.notifications.unshift({ id: DB.notifications.length + 1, to: id, from: S.user.id, text, reason, shift: s.id, store: s.store, when: 'Ahora', read: false }));
    Object.assign(s, { editedBy: S.user.id, editedAt: 'ahora' }); DB.audit.push({ entity: 'shifts', id: s.id, who: S.user.id, when: '2026-11-12 ' + new Date().toTimeString().slice(0, 5), text: text + (reason ? ` · Motivo: ${reason}` : '') }); return to.size; };
  const leadersOf = a => a.kind === 'group' ? DB.users.filter(u => H().leadsGroup(u, H().byId(DB.groups, a.group))).map(u => u.id) : [];
  const shiftLabel = s => `${H().byId(DB.stores, s.store).name} · ${fmtDate(s.date, { weekday: 'short', day: 'numeric' })} ${s.start}–${s.end}`;

  /* ---------- Vista ---------- */
  function view(S) {
    const c = H().byId(DB.campaigns, S.f.campaign) || H().activeCampaign();
    const stores = H().scope.stores(S).filter(st => DB.shifts.some(s => s.campaign === c.id && s.store === st.id));
    const tab = ['tiendas', 'turnos'].includes(S.f.tab) ? S.f.tab : 'calendario';
    if (tab !== 'calendario') S.f.assignmentSelection = null;
    const tabs = `<div class="row wrap" style="margin-bottom:16px"><div class="seg">${[['calendario', 'Calendario por tienda'], ['turnos', 'Listado de turnos'], ['tiendas', 'Listado de tiendas']].map(([k, l]) => `<button class="${tab === k ? 'active' : ''}" data-act="filter" data-k="tab" data-v="${k}">${l}</button>`).join('')}</div><span class="spacer"></span>${H().exportBtn('shifts')}</div>`;
    return tabs + `<div class="fade-in">${tab === 'tiendas' ? storeList(S, c, stores) : tab === 'turnos' && S.f.group ? groupShiftList(S, c) : calendar(S, c, stores)}</div>`;
  }

  function groupShiftList(S, campaign) {
    const group = H().scope.groups(S).find(item => String(item.id) === String(S.f.group));
    if (!group) return `<div class="card">${empty('Grupo no disponible', 'No tienes acceso a este grupo.')}</div>`;
    const shifts = H().scope.shifts(S, campaign.id).filter(shift => shift.assignments.some(assignment => assignment.kind === 'group' && assignment.group === group.id)).sort((first, second) => (first.date + first.start).localeCompare(second.date + second.start));
    const rows = shifts.map(shift => `<button type="button" class="shift-list-row ${S.f.sel === shift.id ? 'selected' : ''}" data-act="shift-open" data-id="${shift.id}" aria-pressed="${S.f.sel === shift.id}"><span><b>${fmtDate(shift.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${shift.start}–${shift.end}</b><span class="small muted shift-list-assignments">${esc(H().byId(DB.stores, shift.store)?.name || 'Tienda no disponible')}</span></span><span class="shift-list-status"><span class="small">${H().filled(shift)}/${shift.capacity} personas</span>${badge(over(shift) > 0 ? 'Supera la capacidad' : H().coverage(shift), over(shift) > 0 ? 'shift-over' : ({ 'Sin cubrir': 'danger', Parcial: 'warn', Cubierto: 'ok' })[H().coverage(shift)])}</span></button>`).join('');
    return `<div class="split"><div class="card"><div class="toolbar"><span>Grupo: <b>${esc(group.code)}</b></span><span class="spacer"></span>${btn('Quitar filtro', { size: 'sm', act: 'filter', data: 'data-k="group" data-v=""' })}</div>${rows || empty('Sin turnos asignados', 'Este grupo no tiene turnos en la campaña actual.')}</div>${sidePanel(S, campaign, shifts)}</div>`;
  }

  function storeList(S, c, stores) {
    const q = (S.f.q || '').toLowerCase(), zf = S.f.zone || '', cov = S.f.cov || 'Todos', only = S.f.store || '';
    const rows = stores.map(st => { const sh = H().scope.shifts(S, c.id).filter(s => s.store === st.id), stt = H().stats(sh);
      return { st, sh, stt, overs: sh.filter(s => over(s) > 0).length, reps: DB.reports.filter(r => !r.solved_by && sh.some(s => s.id === r.shift)).length }; })
      .filter(r => (!only || String(r.st.id) === only) && r.st.name.toLowerCase().includes(q) && (!zf || String(r.st.zone) === zf)
        && (cov === 'Todos' || (cov === 'Por cubrir' ? r.stt.uncovered : cov === 'Sobrecupo' ? r.overs : !r.stt.uncovered)));
    const zones = H().scope.stores(S).map(s => s.zone).filter((z, i, a) => z && a.indexOf(z) === i);
    const coverageFilters = S.user.role === 'admin' ? ['Todos', 'Por cubrir', 'Cubiertas'] : ['Todos', 'Por cubrir', 'Sobrecupo', 'Cubiertas'];
    if (S.user.role === 'admin') return `<div class="card"><div class="toolbar"><div class="input-icon" style="width:220px">${icon('search')}<input class="input" placeholder="Buscar tienda…" data-filter="q" value="${esc(S.f.q || '')}"></div><select class="input" style="width:170px" data-filter="zone"><option value="">Todas las zonas</option>${zones.map(zone => `<option value="${zone}" ${String(zone) === zf ? 'selected' : ''}>${esc(H().zone(zone).name)}</option>`).join('')}</select><span class="spacer"></span><span class="small muted">${rows.length} tiendas</span></div>${UI.table([{ label: 'Tienda', render: row => `${H().R.store(row.st.id)}<div class="small faint">${esc(H().zone(row.st.zone)?.name || 'Sin zona')}</div>` }, { label: 'Asignaciones y cobertura', render: row => row.sh.map(shift => `<div class="row wrap" style="gap:6px;margin:3px 0"><span class="small muted">${fmtDate(shift.date, { weekday: 'short', day: 'numeric' })}</span>${shift.assignments.filter(assignment => !assignment.forGroup).map(assignment => `<span class="row small"><b>${esc(adminAssignmentLabel(assignment))}</b>${badge(H().coverage(shift) === 'Cubierto' ? 'Cubierto' : 'Por cubrir', H().coverage(shift) === 'Cubierto' ? 'ok' : 'warn')}</span>`).join('')}</div>`).join('') }], rows.map(row => ({ ...row, id: row.st.id })))}</div>`;
    return `<div class="card"><div class="toolbar"><div class="input-icon" style="width:220px">${icon('search')}<input class="input" placeholder="Buscar tienda…" data-filter="q" value="${esc(S.f.q || '')}"></div>
        <select class="input" style="width:220px" data-filter="store"><option value="">Todas las tiendas</option>${stores.map(st => `<option value="${st.id}" ${String(st.id) === only ? 'selected' : ''}>${esc(st.name)}</option>`).join('')}</select>
        <select class="input" style="width:170px" data-filter="zone"><option value="">Todas las zonas</option>${zones.map(z => `<option value="${z}" ${String(z) === zf ? 'selected' : ''}>${esc(H().zone(z).name)}</option>`).join('')}</select>
        <div class="seg">${coverageFilters.map(x => `<button class="${cov === x ? 'active' : ''}" data-act="filter" data-k="cov" data-v="${x}">${x}</button>`).join('')}</div>
        <span class="spacer"></span><span class="small muted">${rows.length} tiendas</span></div>
      ${UI.table([
        { label: 'Tienda', render: r => `${H().R.store(r.st.id)}<div class="small faint">${esc(H().storeSub(r.st))} · ${H().R.zone(r.st.zone)}</div>` },
        { label: 'Días y turnos', render: r => `<div class="row wrap" style="gap:4px">${r.sh.map(s => `<span class="badge ${({ 'Sin cubrir': 'danger', Parcial: 'warn', Cubierto: 'ok' })[H().coverage(s)]}" title="${esc(shiftLabel(s))}">${fmtDate(s.date, { weekday: 'short' })} ${s.start}</span>`).join('')}</div>` },
        { label: 'Plazas', render: r => `<div style="width:120px">${progress(r.stt.pct, r.stt.pct >= 100 ? 'ok' : r.stt.pct < 40 ? 'danger' : 'warn')}<div class="small faint" style="margin-top:4px">${r.stt.f}/${r.stt.cap}</div></div>` },
        { label: 'Por cubrir', render: r => r.stt.uncovered ? badge(r.stt.uncovered, 'danger') : '<span class="faint">—</span>' },
        { label: 'Sobrecupo', render: r => r.overs ? badge(r.overs, 'warn') : '<span class="faint">—</span>' },
        { label: 'Incidencias', render: r => r.reps ? badge(r.reps, 'danger') : '<span class="faint">—</span>' },
        { label: 'Colaboradores', render: r => [...new Set(r.sh.flatMap(s => s.assignments.map(a => a.kind === 'group' ? H().byId(DB.groups, a.group)?.collab : a.kind === 'collab' ? a.collab : H().byId(DB.volunteers, a.vol)?.collab)))].filter(Boolean).map(H().R.collab).join(', ') || '<span class="faint">—</span>' },
        { label: '', width: '120px', render: r => btn('Calendario', { size: 'sm', icon: 'cal', act: 'cal-store', data: `data-id="${r.st.id}"` }) },
      ], rows.map(r => ({ ...r, id: r.st.id })))}</div>`;
  }

  function sidePanel(S, c, sh) {
    if (c.status === 'Finalizada') return `<aside class="card card-pad side-pick"><h3>Asignaciones</h3><p class="small muted">Campaña finalizada: consulta los turnos sin modificarlos.</p></aside>`;
    if (!H().can(S, 'shifts.assign') && S.user.role !== 'rtienda') return `<aside class="card card-pad side-pick"><h3>Asignaciones</h3><p class="small muted">Puedes consultar los turnos, pero no tienes permiso para asignar grupos o colaboradores.</p></aside>`;
    const selection = S.f.assignmentSelection;
    const selectedShift = selection && sh.find(shift => shift.id === Number(selection.shiftId));
    const range = selectedShift ? { start: toMinutes(selection.start), end: toMinutes(selection.end) } : null;
    const query = (S.f.pq || '').trim().toLocaleLowerCase('es');
    const availableGroups = H().scope.groups(S).filter(group => !group.archived);
    const groups = availableGroups.filter(group => {
      const members = group.members.map(id => H().vName(H().byId(DB.volunteers, id))).join(' ');
      return !query || `${group.code} ${H().byId(DB.collabs, group.collab)?.name || ''} ${members}`.toLocaleLowerCase('es').includes(query);
    });
    const entities = ['admin', 'coord'].includes(S.user.role) ? H().scope.collabs(S).filter(collab => collab.status === 'Validado' && !collab.archived && (!query || collab.name.toLocaleLowerCase('es').includes(query))) : [];
    const groupMemberIds = new Set(availableGroups.flatMap(group => group.members));
    const volunteers = ['admin', 'rcol', 'rtienda'].includes(S.user.role) ? [] : H().scope.volunteers(S).filter(volunteer => !volunteer.blocked && (!query || `${H().vName(volunteer)} ${H().byId(DB.collabs, volunteer.collab)?.name || ''}`.toLocaleLowerCase('es').includes(query)));
    const selectedSummary = selectedShift
      ? `<div class="calendar-selection-summary"><div class="small muted">Franja seleccionada</div><b>${fmtDate(selection.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${selection.start}–${selection.end}</b><button type="button" class="small" data-act="calendar-clear-selection">Cancelar selección</button></div>`
      : '';
    const busy = (kind, ref) => range && DB.shifts.some(shift => shift.date === selection.date && assignmentIntervals(shift).some(interval => {
      if (interval.assignment.forGroup && S.user.role !== 'rtienda') return false;
      if (interval.end <= range.start || interval.start >= range.end) return false;
      const assignment = interval.assignment;
      if (kind === 'group' && assignment.kind === 'group' && assignment.group === Number(ref)) return true;
      if (kind === 'collab' && assignment.kind === 'collab' && assignment.collab === Number(ref)) return true;
      if (kind === 'vol' && assignment.kind === 'vol' && assignment.vol === Number(ref)) return true;
      const volunteerIds = kind === 'group' ? H().byId(DB.groups, Number(ref))?.members || [] : kind === 'vol' ? [Number(ref)] : [];
      const assignedIds = assignment.kind === 'group' ? H().byId(DB.groups, assignment.group)?.members || [] : assignment.kind === 'vol' ? [assignment.vol] : [];
      return volunteerIds.some(id => assignedIds.includes(id));
    }));
    const item = (kind, ref, title, sub) => {
      const leaderAssignment = S.user.role === 'rtienda';
      const unavailable = Boolean(range && (leaderAssignment ? DB.shifts.some(shift => shift.date === selection.date && memberIntervals(shift, selection.parentIndex).some(interval => interval.assignment.vol === Number(ref) && interval.start < range.end && range.start < interval.end)) : busy(kind, ref)));
      return `<button type="button" class="pick calendar-candidate ${unavailable ? 'disabled' : ''}" ${unavailable ? 'disabled' : `draggable="true" data-drag-kind="${kind}" data-drag-ref="${ref}" data-act="calendar-assign" data-kind="${kind}" data-ref="${ref}"`}>
        ${H().iconBox(kind === 'group' ? 'users' : kind === 'collab' ? 'building' : 'user')}<span class="calendar-candidate-copy"><b class="small">${esc(title)}</b><span class="small muted">${sub}</span></span>${icon(unavailable ? 'lock' : 'plus')}
      </button>`;
    };
    if (S.user.role === 'rtienda') {
      const assignedGroups = groups.filter(group => sh.some(shift => delegatedGroups(S, shift).some(item => item.assignment.group === group.id)));
      return `<aside class="card card-pad side-pick"><div class="row"><h3 style="margin:0">Personas del grupo</h3></div>
        ${selectedSummary}<input id="assignment-search" class="input" aria-label="Buscar personas del grupo" placeholder="Buscar personas…" data-filter="pq" value="${esc(S.f.pq || '')}">
        ${assignedGroups.map(group => `<details ${query ? 'open' : ''}><summary class="small"><b>${esc(group.code)}</b> · ${group.members.length} personas</summary>${group.members.map(id => { const volunteer = H().byId(DB.volunteers, id); return volunteer && !volunteer.blocked && (!query || H().vName(volunteer).toLocaleLowerCase('es').includes(query)) ? item('vol', id, H().vName(volunteer), `${esc(H().byId(DB.collabs, volunteer.collab)?.name || '')} · persona del grupo`) : ''; }).join('')}</details>`).join('') || '<p class="small muted">No hay turnos delegados a tus grupos.</p>'}</aside>`;
    }
    const collaboratorList = H().scope.collabs(S).filter(collab => !collab.archived && collab.status === 'Validado' && (entities.some(entity => entity.id === collab.id) || availableGroups.some(group => group.collab === collab.id)));
    const entityGroups = collaboratorList.map(collaborator => {
      const matchingGroups = groups.filter(group => group.collab === collaborator.id);
      const visible = !query || collaborator.name.toLocaleLowerCase('es').includes(query) || matchingGroups.length > 0;
      if (!visible) return '';
      const draggable = ['admin', 'coord'].includes(S.user.role);
      const summaryAttributes = draggable ? `draggable="true" data-drag-kind="collab" data-drag-ref="${collaborator.id}"` : '';
      const groupItems = matchingGroups.map(group => `<div class="entity-group-entry">${item('group', group.id, group.code, `${H().gsize(group)} personas`)}${S.user.role === 'rcol' && selectedShift ? btn('Delegar', { size: 'sm', act: 'calendar-delegate-group', data: `data-id="${group.id}"` }) : ''}</div>${S.user.role === 'rcol' ? `<div class="entity-group-people">${group.members.map(id => { const volunteer = H().byId(DB.volunteers, id); return volunteer && !volunteer.blocked && (!query || `${H().vName(volunteer)} ${group.code}`.toLocaleLowerCase('es').includes(query)) ? item('vol', id, H().vName(volunteer), `Persona de ${group.code}`) : ''; }).join('')}</div>` : ''}`).join('');
      return `<details class="entity-picker" ${query ? 'open' : ''}><summary class="entity-picker-summary" ${summaryAttributes}><span><b>${esc(collaborator.name)}</b><span class="small muted">${matchingGroups.length} ${matchingGroups.length === 1 ? 'grupo' : 'grupos'}</span></span>${draggable ? '<span class="small muted">Arrastra para asignar la entidad</span>' : ''}</summary><div class="entity-picker-groups">${groupItems || '<span class="small muted">No hay grupos que coincidan.</span>'}</div></details>`;
    }).join('');
    return `<aside class="card card-pad side-pick"><div class="row"><h3 style="margin:0">${S.user.role === 'rcol' ? 'Grupos y personas' : 'Entidades y grupos'}</h3><span class="spacer"></span>${selectedShift && S.user.role !== 'admin' ? btn('', { kind: 'ghost', size: 'sm', icon: 'expand', act: 'shift-detail', data: `data-id="${selectedShift.id}"`, title: 'Ver detalle del turno' }) : ''}</div>
      ${selectedSummary}<input id="assignment-search" class="input" aria-label="Buscar grupos y colaboradores" placeholder="Buscar grupos y colaboradores…" data-filter="pq" value="${esc(S.f.pq || '')}">
      ${entityGroups}
      ${S.user.role === 'coord' && volunteers.length ? `<details class="entity-picker"><summary class="entity-picker-summary"><span><b>Voluntariado independiente</b><span class="small muted">${volunteers.length} personas</span></span></summary>${volunteers.slice(0, 30).map(volunteer => item('vol', volunteer.id, H().vName(volunteer), H().byId(DB.collabs, volunteer.collab)?.name || '')).join('')}</details>` : ''}
      ${!entityGroups && !volunteers.length ? '<p class="small muted">No hay resultados para esta búsqueda.</p>' : ''}</aside>`;
  }
  document.addEventListener('dragstart', event => {
    const item = event.target.closest?.('[data-drag-kind]');
    if (!item) return;
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData('text/plain', JSON.stringify({ kind: item.dataset.dragKind, ref: item.dataset.dragRef }));
  });
  document.addEventListener('input', event => {
    const key = event.target.dataset.storePickerFilter;
    if (!key || !ctx.S) return;
    ctx.S.f.storePicker[key] = event.target.value;
    storePickerResults(ctx.S);
  });
  document.addEventListener('change', event => {
    const key = event.target.dataset.storePickerFilter;
    if (!key || !ctx.S) return;
    ctx.S.f.storePicker[key] = event.target.value;
    storePickerResults(ctx.S);
  });

  function shiftList(days, shifts, state, store, campaign, canEdit, hoursOf) {
    if (state.user.role === 'admin') return `<div class="shift-list">${days.map(date => {
      const dayShifts = shifts.filter(shift => shift.date === date).sort((first, second) => first.start.localeCompare(second.start));
      return `<section class="shift-list-day"><div class="shift-list-heading"><h3>${fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3></div>${dayShifts.length ? dayShifts.map(shift => `<div class="shift-list-row"><span class="shift-list-time">${shift.start}–${shift.end}</span><span class="spacer"></span>${shift.assignments.filter(assignment => !assignment.forGroup).map(assignment => `<span class="row small"><b>${esc(adminAssignmentLabel(assignment))}</b>${badge(H().coverage(shift) === 'Cubierto' ? 'Cubierto' : 'Por cubrir', H().coverage(shift) === 'Cubierto' ? 'ok' : 'warn')}</span>`).join('')}</div>`).join('') : `<div class="small muted shift-list-empty">${hoursOf(date) ? 'Sin turnos' : 'Tienda cerrada'}</div>`}</section>`;
    }).join('')}</div>`;
    const groups = H().scope.groups(state);
    const volunteers = DB.volunteers.filter(volunteer => H().scope.volunteers(state).some(item => item.id === volunteer.id) || groups.some(group => group.members.includes(volunteer.id)));
    const groupQuery = (state.f.listGroup || '').trim().toLocaleLowerCase('es');
    const volunteerQuery = (state.f.listVolunteer || '').trim().toLocaleLowerCase('es');
    const matchingGroups = new Set(groups.filter(group => group.code.toLocaleLowerCase('es').includes(groupQuery)).map(group => group.id));
    const matchingVolunteers = new Set(volunteers.filter(volunteer => H().vName(volunteer).toLocaleLowerCase('es').includes(volunteerQuery)).map(volunteer => volunteer.id));
    const filtered = Boolean(groupQuery || volunteerQuery);
    const matches = shift => shift.assignments.some(assignment => {
      if (groupQuery && (assignment.kind !== 'group' || !matchingGroups.has(assignment.group))) return false;
      if (!volunteerQuery) return true;
      if (assignment.kind === 'vol') return matchingVolunteers.has(assignment.vol);
      if (assignment.kind !== 'group') return false;
      const members = assignment.members || (assignment.people ? [] : H().byId(DB.groups, assignment.group)?.members || []);
      return members.some(member => matchingVolunteers.has(member));
    });
    const visibleShifts = filtered ? shifts.filter(matches) : shifts;
    const filters = `<div class="toolbar shift-list-filters"><label>Grupo <input class="input" type="search" list="shift-filter-groups" data-filter="listGroup" value="${esc(state.f.listGroup || '')}" placeholder="Buscar grupo…" autocomplete="off"></label><datalist id="shift-filter-groups">${groups.map(group => `<option value="${esc(group.code)}"></option>`).join('')}</datalist><label>Persona <input class="input" type="search" list="shift-filter-volunteers" data-filter="listVolunteer" value="${esc(state.f.listVolunteer || '')}" placeholder="Buscar persona…" autocomplete="off"></label><datalist id="shift-filter-volunteers">${volunteers.map(volunteer => `<option value="${esc(H().vName(volunteer))}"></option>`).join('')}</datalist></div>`;
    if (filtered && !visibleShifts.length) return `${filters}<div class="shift-list-empty small muted">No hay turnos que coincidan con los filtros en esta tienda.</div>`;
    return `${filters}<div class="shift-list">${days.map(date => {
      const dayShifts = visibleShifts.filter(shift => shift.date === date).sort((first, second) => first.start.localeCompare(second.start));
      if (filtered && !dayShifts.length) return '';
      return `<section class="shift-list-day"><div class="shift-list-heading"><h3>${fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3>${canEdit && hoursOf(date) ? btn('Nuevo turno', { size: 'sm', icon: 'plus', act: 'shift-new', data: `data-store="${store.id}" data-date="${date}" data-c="${campaign.id}"` }) : ''}</div>
        ${dayShifts.length ? dayShifts.map(shift => {
          const coverage = over(shift) > 0 ? 'Supera la capacidad' : H().coverage(shift);
          const tone = over(shift) > 0 ? 'shift-over' : ({ 'Sin cubrir': 'danger', Parcial: 'warn', Cubierto: 'ok' })[coverage];
          const assignments = shift.assignments.map(assignment => esc(H().asgText(assignment)) + (assignment.kind !== 'vol' ? ` (${H().asgPeople(assignment)})` : '')).join(', ') || 'Sin asignar';
          return `<button type="button" class="shift-list-row ${state.f.sel === shift.id ? 'selected' : ''}" data-act="shift-open" data-id="${shift.id}" aria-pressed="${state.f.sel === shift.id}"><span><span class="shift-list-time">${shift.start}–${shift.end}</span><span class="small muted shift-list-assignments">${assignments}</span></span><span class="shift-list-status"><span class="small">${H().filled(shift)}/${shift.capacity} personas</span>${badge(coverage, tone)}</span></button>`;
        }).join('') : `<div class="small muted shift-list-empty">${hoursOf(date) ? 'Sin turnos' : 'Tienda cerrada'}</div>`}</section>`;
    }).join('')}</div>`;
  }

  function calendar(S, c, stores) {
    if (!stores.length) return `<div class="card">${empty('Sin tiendas', 'No hay tiendas con turnos en tu ámbito para esta campaña.')}</div>`;
    const st = stores.find(x => String(x.id) === String(S.f.store)) || stores[0];
    const assigningGroup = S.user.role === 'admin' ? null : H().scope.groups(S).find(group => String(group.id) === S.f.assignGroup);
    const dates = campaignDates(c);
    if (!dates.length) return `<div class="card">${empty('Sin fechas de voluntariado', 'La campaña todavía no tiene días de voluntariado.')}</div>`;
    const mode = S.f.tab === 'turnos' ? 'list' : S.f.calendarView || 'week';
    const periods = calendarPeriods(dates, mode);
    const days = periods.find(period => period.includes(S.f.calendarDate)) || periods[0];
    const sh = H().scope.shifts(S, c.id).filter(s => s.store === st.id), canEdit = canEditCalendar(S, c, sh), canCreateShift = H().can(S, 'shifts.assign') && S.user.role !== 'admin' && c.status !== 'Finalizada';
    const hoursOf = date => { const exc = DB.scheduleExceptions.filter(e => e.store === st.id && e.date === date); if (exc.length) return exc.some(e => e.closed) ? null : exc;
      const wd = (new Date(date + 'T12:00').getDay() + 6) % 7 + 1, t = DB.schedules.filter(h => h.store === st.id && h.week_day === wd); return t.length ? t : null; };
    const top = t => (toMinutes(t) - HOUR_FROM * 60) / 60 * HOUR_PX;
    const shiftsForDate = date => sh.filter(shift => shift.date === date);
    const assignmentCard = (shift, interval) => {
      const { assignment, index, start, end } = interval;
      const height = top(minToStr(end)) - top(minToStr(start));
      const type = assignment.kind === 'group' ? 'group' : assignment.kind === 'collab' ? 'collab' : 'volunteer';
      const title = H().asgText(assignment) || 'Asignación';
      const collaborator = assignment.kind === 'group' ? H().byId(DB.groups, assignment.group)?.collab : assignment.kind === 'vol' ? H().byId(DB.volunteers, assignment.vol)?.collab : null;
      const subline = assignment.kind === 'collab' ? 'Entidad colaboradora' : H().byId(DB.collabs, collaborator)?.name;
      return `<button type="button" class="cal-assignment ${type}" style="top:${top(minToStr(start))}px;height:${height}px" data-act="${canEdit ? 'assignment-menu' : 'shift-detail'}" data-id="${shift.id}" ${canEdit ? `data-i="${index}"` : ''} title="${esc(`${title}${subline ? ` · ${subline}` : ''} · ${minToStr(start)}–${minToStr(end)}`)}" aria-label="${canEdit ? 'Opciones para' : 'Ver detalle de'} ${esc(title)}, ${minToStr(start)} a ${minToStr(end)}">
        ${canEdit ? '<i class="cal-assignment-edge top" data-edge="top" aria-hidden="true"></i><i class="cal-assignment-edge bottom" data-edge="bottom" aria-hidden="true"></i>' : ''}<span class="cal-assignment-time">${minToStr(start)}–${minToStr(end)}</span><b>${esc(title)}</b>${height >= 36 && subline ? `<span class="cal-assignment-entity">${esc(subline)}</span>` : ''}${assignment.kind === 'group' && assignment.people && !assignment.members ? '<span class="cal-assignment-pending">Falta elegir asistentes</span>' : ''}
      </button>`;
    };
    const adminAssignmentCard = (shift, interval) => {
      const { assignment, start, end } = interval;
      const label = adminAssignmentLabel(assignment);
      const covered = H().coverage(shift) === 'Cubierto';
      return `<div class="cal-admin-assignment" style="top:${top(minToStr(start))}px;height:${top(minToStr(end)) - top(minToStr(start))}px"><b>${esc(label)}</b><span class="cal-admin-coverage ${covered ? 'covered' : 'uncovered'}">${covered ? 'Cubierto' : 'Por cubrir'}</span></div>`;
    };
    const col = date => { const on = dates.includes(date), hrs = on && hoursOf(date);
      const dayShifts = on ? shiftsForDate(date) : [];
      const selected = S.f.assignmentSelection && S.f.assignmentSelection.date === date && dayShifts.some(shift => shift.id === Number(S.f.assignmentSelection.shiftId)) && canEdit;
      const selectedTop = selected ? top(S.f.assignmentSelection.start) : 0;
      const selectedHeight = selected ? top(S.f.assignmentSelection.end) - selectedTop : 0;
      return `<div class="cal-col ${on ? '' : 'off'}" data-date="${date}">
        ${dayShifts.flatMap(shift => calendarOpenRanges(S, shift).map(window => `<div class="cal-open" data-shift-id="${shift.id}" style="top:${top(minToStr(window.start))}px;height:${top(minToStr(window.end)) - top(minToStr(window.start))}px" title="Franja disponible ${minToStr(window.start)}–${minToStr(window.end)}"></div>`)).join('')}
        ${on && !hrs ? '<div class="cal-note small">Tienda cerrada</div>' : ''}${on && hrs && !dayShifts.length ? '<div class="cal-note small">Sin turnos</div>' : ''}${!on ? '<div class="cal-note small">Sin voluntariado</div>' : ''}
        ${S.user.role === 'admin'
          ? dayShifts.flatMap(shift => assignmentIntervals(shift).filter(interval => !interval.assignment.forGroup).map(interval => adminAssignmentCard(shift, interval))).join('')
          : dayShifts.flatMap(shift => assignmentIntervals(shift).filter(interval => S.user.role === 'rtienda' ? interval.assignment.forGroup && delegatedGroups(S, shift).some(item => item.index === interval.assignment.parentIndex) : !interval.assignment.forGroup).map(interval => assignmentCard(shift, interval))).join('')}
        ${selected ? `<div class="cal-selection" style="top:${selectedTop}px;height:${selectedHeight}px" aria-hidden="true"></div>` : ''}</div>`; };
    const someoneElse = S.user.role === 'admin' ? null : DB.users.find(u => u.id !== S.user.id && ((u.role === 'rcol' && sh.some(s => s.assignments.some(a => (a.kind === 'group' ? H().byId(DB.groups, a.group)?.collab : a.collab) === u.collab))) || (u.role === 'coord' && H().zonesOf(u.id, c.id).includes(st.zone))));
    const lastEdit = S.user.role === 'admin' ? null : sh.filter(s => s.editedBy).at(-1);
    const storeSummary = S.user.role === 'admin' ? '' : `<span class="small muted">${esc(H().storeSub(st))} · ${H().R.zone(st.zone)} · ${st.checkout_shelfs} ${st.checkout_shelfs === 2 ? 'líneas' : 'línea'} de caja${H().can(S, 'history.last') && DB.history[st.id] ? ` · anterior: ${H().R.collab(DB.history[st.id])}` : ''}</span>`;
    return `${assigningGroup ? `<div class="card card-pad small" style="margin-bottom:12px">Selecciona una tienda y una franja blanca para asignar el grupo <b>${esc(assigningGroup.code)}</b>. El grupo aparecerá en el panel si está disponible.</div>` : ''}<div class="card" style="margin-bottom:12px"><div class="toolbar store-calendar-toolbar" style="border:0">
        <button type="button" class="btn sm store-picker-trigger" data-act="store-picker" aria-haspopup="dialog">${icon('store')}<span>${esc(st.name)}</span>${icon('chev')}</button>
        ${storeSummary}
        <span class="spacer"></span>${someoneElse ? `<span class="presence small" title="Simulación de presencia en tiempo real"><span class="dot" style="background:var(--ok)"></span>${esc(someoneElse.name)} también está en esta tienda</span>` : ''}</div>
        ${lastEdit ? `<div class="small faint" style="padding:0 16px 12px">Último cambio: ${H().R.user(lastEdit.editedBy)}, ${esc(lastEdit.editedAt)}. Los cambios de otros usuarios aparecen al momento.</div>` : ''}</div>
      <div class="split"><div style="min-width:0"><div class="card calendar-card">${mode === 'list' ? shiftList(days, sh, S, st, c, canCreateShift, hoursOf) : `${calendarToolbar(mode, periods, days, dates)}<div class="cal" style="--calendar-days:${days.length}"><div class="cal-head"><div></div>${days.map(d => `<div class="cal-day ${dates.includes(d) ? '' : 'off'}"><b>${WEEKDAYS[(new Date(d + 'T12:00').getDay() + 6) % 7]} ${fmtDate(d)}</b>${dates.includes(d) && canCreateShift ? btn('', { kind: 'ghost', size: 'sm', icon: 'plus', act: 'shift-new', data: `data-store="${st.id}" data-date="${d}" data-c="${c.id}"`, title: 'Nuevo turno' }) : ''}</div>`).join('')}</div>
        <div class="cal-body" data-can="${canEdit ? 1 : 0}" data-store="${st.id}" data-c="${c.id}" style="height:${(HOUR_TO - HOUR_FROM) * HOUR_PX}px"><div class="cal-hours">${Array.from({ length: HOUR_TO - HOUR_FROM }, (_, i) => `<div style="height:${HOUR_PX}px">${String(HOUR_FROM + i).padStart(2, '0')}:00</div>`).join('')}</div>${days.map(col).join('')}</div></div>`}</div>
       ${mode === 'list' ? '' : `<div class="row wrap small muted calendar-legend"><span class="row"><span class="legend assignable"></span>Franja disponible</span><span class="row"><span class="legend assignment"></span>Grupo o colaborador asignado</span><span class="row"><span class="legend outside"></span>Fuera de turno</span></div>`}</div>${sidePanel(S, c, sh.filter(shift => days.includes(shift.date)))}</div>`;
  }

  /* ---------- Modales ---------- */
  function shiftModal(S, id) {
    const s = H().byId(DB.shifts, id), st = H().byId(DB.stores, s.store), campaign = H().byId(DB.campaigns, s.campaign), f = H().filled(s), o = over(s), canEdit = H().can(S, 'shifts.assign') && campaign?.status !== 'Finalizada';
    modal(`${esc(st.name)}`, `<div class="small muted" style="margin-top:-8px;margin-bottom:12px">${fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' })} · ${H().R.zone(st.zone)}</div>
      <div class="form-grid"><div class="field"><label>Inicio</label><input class="input" type="time" id="sh-start" value="${s.start}" ${canEdit ? '' : 'disabled'}></div><div class="field"><label>Fin</label><input class="input" type="time" id="sh-end" value="${s.end}" ${canEdit ? '' : 'disabled'}></div>
        <div class="field"><label>Capacidad</label><input class="input" type="number" min="1" id="sh-cap" value="${s.capacity}" ${canEdit ? '' : 'disabled'}></div></div>
      <div style="margin:14px 0 6px">${progress(Math.min(100, f / s.capacity * 100), o > 0 ? 'warn' : f >= s.capacity ? 'ok' : f ? 'warn' : 'danger')}</div><div class="small muted">${f} de ${s.capacity} personas</div>
      ${o > 0 ? `<div class="card card-pad small" style="margin-top:10px;background:var(--warn-bg);border-color:transparent">${icon('alert')} Supera la capacidad en <b>${o}</b>. Ajusta cuántas personas van de cada grupo o reparte el resto en otro turno. El responsable del colaborador decide quién va; al líder le llega cuántos van.</div>` : ''}
      <h3 style="margin:16px 0 8px">Asignaciones</h3>
      ${s.assignments.length ? s.assignments.map((a, i) => `<div class="list-item">${H().asgIcon(a)}<div style="flex:1"><b class="small">${esc(H().asgText(a))}</b><div class="small muted">${a.kind === 'group' ? `Grupo de ${H().gsize(H().byId(DB.groups, a.group))} personas${a.people ? (a.members ? ` · elegidos: ${a.members.length}` : ' · <b style="color:var(--warn)">falta elegir quién va</b>') : ''}` : a.kind === 'collab' ? 'Entidad sin grupos' : 'Voluntario'}</div></div>
          ${canEdit && a.kind === 'group' && S.user.role === 'rcol' && H().byId(DB.groups, a.group)?.collab === S.user.collab ? btn(a.delegateToLeader ? 'Retirar delegación' : 'Delegar al responsable de grupo', { size: 'sm', act: 'toggle-group-delegation', data: `data-id="${s.id}" data-i="${i}"` }) : ''}${canEdit && a.kind === 'group' && a.people && S.user.role === 'rcol' && H().byId(DB.groups, a.group)?.collab === S.user.collab ? btn(a.members ? 'Cambiar' : 'Elegir', { size: 'sm', act: 'nominate', data: `data-id="${s.id}" data-i="${i}"` }) : ''}${a.kind !== 'vol' ? `<label class="row small">Van <input class="input inline" style="width:64px" type="number" min="1" data-people="${i}" value="${H().asgPeople(a)}" ${canEdit ? '' : 'disabled'}></label>` : ''}
        ${canEdit ? btn('', { kind: 'ghost danger', size: 'sm', icon: 'x', act: 'shift-unassign', data: `data-id="${s.id}" data-i="${i}"`, title: 'Quitar' }) : ''}</div>`).join('') : '<div class="small muted">Sin asignar.</div>'}
      ${S.user.role === 'admin' ? `<div style="margin-top:16px">${H().auditCard('shifts', s.id)}</div>` : ''}
      ${canEdit ? `<div class="field" style="margin-top:16px"><label>Motivo del cambio (se envía en el aviso)</label><textarea class="input" id="sh-reason" rows="2" placeholder="Ej. la tienda abre media hora antes"></textarea><span class="hint">Avisamos a los líderes de grupo, responsables de colaborador y coordinación afectados.</span></div>` : ''}`,
      (canEdit ? btn('Eliminar turno', { kind: 'ghost danger', act: 'shift-delete', data: `data-id="${s.id}"` }) : '')
       + (canEdit ? btn('Guardar cambios', { kind: 'primary', icon: 'check', act: 'shift-save', data: `data-id="${s.id}"` }) : btn('Cerrar', { act: 'close' })));
  }

  function memberAssignmentModal(shiftId, assignmentIndex) {
    const shift = H().byId(DB.shifts, Number(shiftId)), assignment = shift?.assignments[Number(assignmentIndex)];
    if (!shift || !assignment?.forGroup) return;
    modal('Editar persona asignada', `<p class="small muted">${esc(H().vName(H().byId(DB.volunteers, assignment.vol)))} · ${esc(H().byId(DB.groups, assignment.forGroup)?.code || '')}</p><div class="form-grid"><div class="field"><label>Inicio</label><input id="member-start" class="input" type="time" value="${assignment.start}"></div><div class="field"><label>Fin</label><input id="member-end" class="input" type="time" value="${assignment.end}"></div></div>`, btn('Cancelar', { act: 'close' }) + btn('Guardar', { kind: 'primary', act: 'member-assignment-save', data: `data-id="${shift.id}" data-i="${assignmentIndex}"` }), 'sm');
  }

  function freeRangeAt(shift, minute, excludedIndex = -1) {
    const start = toMinutes(shift.start), end = toMinutes(shift.end);
    if (minute < start || minute >= end) return null;
    const occupied = assignmentIntervals(shift).filter(interval => interval.index !== excludedIndex && !interval.assignment.forGroup).sort((first, second) => first.start - second.start);
    if (occupied.some(interval => minute >= interval.start && minute < interval.end)) return null;
    const previous = occupied.filter(interval => interval.end <= minute).reduce((latest, interval) => Math.max(latest, interval.end), start);
    const next = occupied.filter(interval => interval.start > minute).reduce((earliest, interval) => Math.min(earliest, interval.start), end);
    return { start: previous, end: next };
  }

  function firstFreeRange(shift) {
    const start = toMinutes(shift.start), end = toMinutes(shift.end);
    const occupied = assignmentIntervals(shift).sort((first, second) => first.start - second.start);
    let cursor = start;
    for (const interval of occupied) {
      if (interval.start - cursor >= MIN_LEN) return { start: cursor, end: interval.start };
      cursor = Math.max(cursor, interval.end);
    }
    return end - cursor >= MIN_LEN ? { start: cursor, end } : null;
  }

  function findShiftAt(storeId, campaignId, date, minute) {
    return DB.shifts.find(shift => shift.store === Number(storeId) && shift.campaign === Number(campaignId) && shift.date === date && minute >= toMinutes(shift.start) && minute < toMinutes(shift.end));
  }

  function assignCandidate(S, kind, ref, range, render, delegateToLeader = false) {
    const shift = DB.shifts.find(item => item.id === Number(range?.shiftId));
    if (!shift || shift.date !== range.date || !range.start || !range.end) return toast('Selecciona una franja disponible antes de asignar.');
    const campaign = H().byId(DB.campaigns, shift.campaign);
    if (!campaign || campaign.status === 'Finalizada' || (!H().can(S, 'shifts.assign') && S.user.role !== 'rtienda')) return toast('No tienes permiso para modificar estas asignaciones.');
    const start = toMinutes(range.start), end = toMinutes(range.end);
    if (end <= start) return toast('La franja seleccionada no es válida.');
    const available = availableRangeFor(S, shift, start);
    if (!available || start < available.start || end > available.end || (S.user.role === 'rtienda' && available.parentIndex !== Number(range.parentIndex))) return toast('Ese espacio ya no está disponible. Selecciona otra franja.');
    const group = kind === 'group' ? H().scope.groups(S).find(item => item.id === Number(ref)) : null;
    const collaborator = kind === 'collab' ? H().scope.collabs(S).find(item => item.id === Number(ref) && item.status === 'Validado') : null;
    const volunteer = kind === 'vol' ? H().scope.volunteers(S).find(item => item.id === Number(ref) && !item.blocked) : null;
    if ((kind === 'group' && !group) || (kind === 'collab' && !collaborator) || (kind === 'vol' && !volunteer)) return toast('El grupo o colaborador ya no está disponible.');
    const parentGroup = S.user.role === 'rtienda' ? H().byId(DB.groups, shift.assignments[Number(range.parentIndex)]?.group) : null;
    if (S.user.role === 'rtienda' && (kind !== 'vol' || !parentGroup?.members.includes(volunteer.id))) return toast('Solo puedes asignar personas de tu grupo delegado.');
    assignmentIntervals(shift).forEach(interval => {
      interval.assignment.start ||= minToStr(interval.start);
      interval.assignment.end ||= minToStr(interval.end);
    });
    const assignment = S.user.role === 'rtienda'
      ? { kind: 'vol', vol: volunteer.id, forGroup: parentGroup.id, parentIndex: Number(range.parentIndex), start: minToStr(start), end: minToStr(end) }
      : kind === 'group'
      ? { kind, group: group.id, ...(delegateToLeader ? { delegateToLeader: true } : {}), start: minToStr(start), end: minToStr(end) }
      : kind === 'collab'
        ? { kind, collab: collaborator.id, people: shift.capacity, start: minToStr(start), end: minToStr(end) }
        : { kind, vol: volunteer.id, start: minToStr(start), end: minToStr(end) };
    shift.assignments.push(assignment);
    const label = H().asgText(assignment);
    const timeLabel = `${minToStr(start)}–${minToStr(end)}`;
    const count = notify(S, shift, `${label} asignado a ${shiftLabel(shift)} · ${timeLabel}`, '', leadersOf(assignment));
    const reference = kind === 'group' ? { group: group.id, store: shift.store } : kind === 'collab' ? { collab: collaborator.id, store: shift.store } : { store: shift.store };
    const subject = kind === 'group' ? 'el grupo' : kind === 'collab' ? 'el colaborador' : 'un voluntario';
    DB.activity.unshift({ who: S.user.id, text: `asignó ${subject} a {store}`, refs: reference, when: 'Ahora' });
    S.f.assignmentSelection = null;
    S.f.sel = shift.id;
    render();
    toast(S.user.role === 'admin'
      ? `Asignación añadida · cobertura actualizada · ${count} avisos enviados`
      : `<b>${esc(label)}</b> asignado · ${timeLabel} · ${count} avisos enviados`);
  }

  function showAssignmentOptions(shiftId, assignmentIndex, target) {
    document.querySelector('.assignment-actions-popover')?.remove();
    const rect = target.getBoundingClientRect();
    const popover = document.createElement('div');
    popover.className = 'assignment-actions-popover';
    popover.style.left = `${Math.max(8, Math.min(rect.right + 8, window.innerWidth - 170))}px`;
    popover.style.top = `${Math.max(8, Math.min(rect.top, window.innerHeight - 100))}px`;
    popover.innerHTML = `<button type="button" data-act="assignment-edit" data-id="${shiftId}" data-i="${assignmentIndex}">Editar</button><button type="button" class="danger" data-act="assignment-unassign" data-id="${shiftId}" data-i="${assignmentIndex}">Desasignar</button>`;
    document.body.append(popover);
  }

  function newShiftModal(d) {
    const st = H().byId(DB.stores, d.store);
    modal('Nuevo turno', `<p class="small muted" style="margin-top:0">${esc(st.name)} · ${fmtDate(d.date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <div class="seg" style="margin-bottom:12px"><button data-act="shift-preset" data-v="morning">Mañana</button><button data-act="shift-preset" data-v="afternoon">Tarde</button></div>
      <div class="form-grid"><div class="field"><label>Inicio</label><input class="input" type="time" id="ns-start" value="${d.start || '10:00'}"></div><div class="field"><label>Fin</label><input class="input" type="time" id="ns-end" value="${d.end || '12:00'}"></div>
      <div class="field"><label>Capacidad</label><input class="input" type="number" min="1" id="ns-cap" value="${st.checkout_shelfs === 2 ? DB.settings.twoLinesCapacity : DB.settings.baseCapacity}"></div></div>`,
      btn('Cancelar', { act: 'close' }) + btn('Crear turno', { kind: 'primary', icon: 'check', act: 'shift-create', data: `data-store="${d.store}" data-date="${d.date}" data-c="${d.c}"` }), 'sm');
  }

  /* ---------- Acciones ---------- */
  const actions = (S, render) => ({
    assign: d => {
      const shift = H().byId(DB.shifts, Number(d.id));
      if (!shift || !H().can(S, 'shifts.assign') || H().byId(DB.campaigns, shift.campaign)?.status === 'Finalizada') return toast('No tienes permiso para modificar estas asignaciones.');
      const range = firstFreeRange(shift);
      if (!range) return toast('Este turno no tiene espacio libre para asignar.');
      const filters = { campaign: shift.campaign, store: String(shift.store), tab: 'calendario', assignmentSelection: { shiftId: shift.id, date: shift.date, start: minToStr(range.start), end: minToStr(range.end) } };
      S.pendingF = filters;
      if (location.hash.startsWith('#/turnos')) {
        Object.assign(S.f, filters);
        S.pendingF = null;
        render();
      } else location.hash = '#/turnos';
    },
    'cal-store': d => { S.f.store = d.id; S.f.tab = 'calendario'; S.f.assignmentSelection = null; render(); },
    'store-picker': () => {
      const campaign = H().byId(DB.campaigns, S.f.campaign) || H().activeCampaign();
      const stores = H().scope.stores(S).filter(store => DB.shifts.some(shift => shift.campaign === campaign.id && shift.store === store.id));
      storePickerModal(S, campaign, stores);
    },
    'store-select': d => {
      S.f.store = String(d.id);
      S.f.assignmentSelection = null;
      S.f.sel = null;
      S.f.pq = '';
      S.f.storePickerContext = null;
      close();
      render();
      document.querySelector('.store-picker-trigger')?.focus();
    },
    'calendar-view': data => { S.f.calendarView = data.view; S.f.assignmentSelection = null; render(); document.getElementById('calendar-view-button').focus(); },
    'calendar-step': data => {
      S.f.calendarDate = data.date;
      S.f.assignmentSelection = null;
      render();
      const button = document.getElementById(`calendar-${data.direction}`);
      const nextFocus = button?.disabled ? document.querySelector('.calendar-arrows button:not(:disabled)') : button;
      (nextFocus || document.getElementById('calendar-view-button')).focus();
    },
    'shift-open': d => { S.f.sel = Number(d.id); render(); },
    'shift-detail': d => shiftModal(S, d.id),
    'toggle-group-delegation': d => {
      const shift = H().byId(DB.shifts, Number(d.id)), assignment = shift?.assignments[Number(d.i)];
      if (!shift || assignment?.kind !== 'group' || S.user.role !== 'rcol') return;
      assignment.delegateToLeader = !assignment.delegateToLeader;
      notify(S, shift, `${assignment.delegateToLeader ? 'Delegada' : 'Retirada la delegación de'} la asignación del grupo ${H().asgText(assignment)} · ${shiftLabel(shift)}`);
      shiftModal(S, shift.id);
      render();
      toast(assignment.delegateToLeader ? 'El responsable de grupo ya puede asignar sus personas.' : 'Se ha retirado el permiso de asignación al responsable de grupo.');
    },
    'assignment-menu': (d, element) => showAssignmentOptions(d.id, d.i, element),
    'assignment-edit': d => {
      document.querySelector('.assignment-actions-popover')?.remove();
      const assignment = H().byId(DB.shifts, Number(d.id))?.assignments[Number(d.i)];
      if (assignment?.forGroup && S.user.role === 'rtienda') return memberAssignmentModal(d.id, d.i);
      shiftModal(S, d.id);
    },
    'member-assignment-save': d => {
      const shift = H().byId(DB.shifts, Number(d.id)), assignment = shift?.assignments[Number(d.i)];
      const start = document.getElementById('member-start')?.value, end = document.getElementById('member-end')?.value;
      if (!shift || !assignment?.forGroup || !start || !end || end <= start) return toast('Indica un horario válido.');
      const available = availableRangeFor(S, shift, toMinutes(start), Number(d.i));
      if (!available || available.parentIndex !== assignment.parentIndex || toMinutes(end) > available.end) return toast('Ese horario se solapa o queda fuera de la franja delegada.');
      Object.assign(assignment, { start, end });
      notify(S, shift, `${H().asgText(assignment)} actualizado en ${shiftLabel(shift)} · ${start}–${end}`);
      close();
      render();
      toast('Horario de la persona actualizado.');
    },
    'assignment-unassign': d => {
      const shift = H().byId(DB.shifts, Number(d.id)), assignment = shift?.assignments[Number(d.i)];
      const permitted = H().can(S, 'shifts.assign') || (S.user.role === 'rtienda' && assignment?.forGroup && delegatedGroups(S, shift).some(item => item.index === assignment.parentIndex));
      if (!shift || !assignment || !permitted) return;
      notify(S, shift, `${H().asgText(assignment)} ya no está asignado al turno ${shiftLabel(shift)}`, '', leadersOf(assignment));
      shift.assignments.splice(Number(d.i), 1);
      document.querySelector('.assignment-actions-popover')?.remove();
      render();
      toast(`${esc(H().asgText(assignment))} desasignado; el turno se mantiene.`);
    },
    'calendar-clear-selection': () => { S.f.assignmentSelection = null; render(); },
    'calendar-assign': d => assignCandidate(S, d.kind, d.ref, S.f.assignmentSelection, render),
    'calendar-delegate-group': d => {
      if (S.user.role !== 'rcol' || !S.f.assignmentSelection) return toast('Selecciona una franja antes de delegar el grupo.');
      assignCandidate(S, 'group', d.id, S.f.assignmentSelection, render, true);
    },
    'calendar-select-shift': d => {
      const shift = H().byId(DB.shifts, Number(d.id));
      const range = shift && firstFreeRange(shift);
      if (!shift || !range) return toast('Este turno no tiene espacio libre para asignar.');
      S.f.store = String(shift.store);
      S.f.assignmentSelection = { shiftId: shift.id, date: shift.date, start: minToStr(range.start), end: minToStr(range.end) };
      close();
      render();
    },
    'shift-new': d => newShiftModal(d),
    'shift-preset': d => { const st = H().byId(DB.stores, document.querySelector('[data-act="shift-create"]').dataset.store), h = DB.schedules.find(x => x.store === st.id) || { open: '09:00', close: '21:30' };
      const [a, b] = d.v === 'morning' ? [h.open, DB.settings.morningEnd] : [DB.settings.afternoonStart, h.close]; document.getElementById('ns-start').value = a; document.getElementById('ns-end').value = b; },
    'shift-create': d => { const start = document.getElementById('ns-start').value, end = document.getElementById('ns-end').value;
      if (!start || !end || end <= start) return toast('La hora de fin debe ser posterior a la de inicio');
      DB.shifts.push({ id: Math.max(...DB.shifts.map(s => s.id)) + 1, campaign: Number(d.c), store: Number(d.store), date: d.date, slot: start < '14:00' ? 'Mañana' : 'Tarde', start, end, capacity: Number(document.getElementById('ns-cap').value) || 2, notes: '', assignments: [], editedBy: S.user.id, editedAt: 'ahora' });
      close(); render(); toast(`Turno ${start}–${end} creado`); },
    'shift-save': d => { const s = H().byId(DB.shifts, d.id), reason = document.getElementById('sh-reason').value.trim(), start = document.getElementById('sh-start').value, end = document.getElementById('sh-end').value;
      if (end <= start) return toast('La hora de fin debe ser posterior a la de inicio');
      const changes = []; if (start !== s.start || end !== s.end) changes.push(`horario ${s.start}–${s.end} → ${start}–${end}`);
      const cap = Number(document.getElementById('sh-cap').value); if (cap !== s.capacity) changes.push(`capacidad ${s.capacity} → ${cap}`);
      const leaders = [];
      document.querySelectorAll('[data-people]').forEach(el => { const a = s.assignments[el.dataset.people], n = Number(el.value); if (n && n !== H().asgPeople(a)) { changes.push(`${H().asgText(a)}: van ${n}`); a.people = n; leaders.push(...leadersOf(a)); } });
      if (!changes.length) return close();
      Object.assign(s, { start, end, capacity: cap, slot: start < '14:00' ? 'Mañana' : 'Tarde' });
      const n = notify(S, s, `Turno actualizado (${shiftLabel(s)}): ${changes.join('; ')}`, reason, leaders);
      close(); render(); toast(`Turno actualizado · ${n} avisos enviados`); },
    'shift-unassign': d => { const s = H().byId(DB.shifts, d.id), reason = document.getElementById('sh-reason')?.value.trim() || '', a = s.assignments[d.i];
      notify(S, s, `${H().asgText(a)} ya no está en el turno ${shiftLabel(s)}`, reason, leadersOf(a)); s.assignments.splice(d.i, 1); shiftModal(S, s.id); render(); toast(`${esc(H().asgText(a))} quitado del turno`); },
    'shift-delete': d => { const s = H().byId(DB.shifts, d.id), reason = document.getElementById('sh-reason')?.value.trim() || '';
      UI.confirm('Eliminar turno', `¿Eliminar el turno ${esc(shiftLabel(s))}? Se avisará a los afectados.`, () => { notify(S, s, `Turno eliminado: ${shiftLabel(s)}`, reason); DB.shifts.splice(DB.shifts.indexOf(s), 1); close(); render(); toast('Turno eliminado'); }, 'Eliminar'); },
    'notif-open': d => { const n = DB.notifications.find(x => x.id === Number(d.id)); n.read = true; S.notif = false; S.pendingF = { store: String(n.store), tab: 'calendario' }; location.hash = '#/turnos'; render(); },
    'notif-toggle': () => { S.notif = !S.notif; S.menu = false; render(); },
    'notif-read-all': () => { DB.notifications.filter(n => n.to === S.user.id).forEach(n => { n.read = true; }); render(); },
  });

  const bell = S => { const mine = DB.notifications.filter(n => n.to === S.user.id), unread = mine.filter(n => !n.read).length;
    return `<div class="menu-wrap"><button class="btn ghost icon" data-act="notif-toggle" title="Avisos" style="position:relative">${icon('bell')}${unread ? `<span class="count" style="position:absolute;top:-4px;right:-4px">${unread}</span>` : ''}</button>
      ${S.notif ? `<div class="menu" style="width:340px"><div class="row" style="padding:8px 10px"><b>Avisos</b><span class="spacer"></span>${unread ? `<button class="small" data-act="notif-read-all">Marcar leídos</button>` : ''}</div><hr>
        ${mine.length ? mine.slice(0, 8).map(n => `<button data-act="notif-open" data-id="${n.id}" style="align-items:flex-start;${n.read ? 'opacity:.6' : ''}"><div style="text-align:left"><div class="small">${esc(n.text)}</div>${n.reason ? `<div class="small muted">Motivo: ${esc(n.reason)}</div>` : ''}<div class="small faint">${esc(H().byId(DB.users, n.from)?.name || '')} · ${esc(n.when)}</div></div></button>`).join('') : '<div class="small muted" style="padding:10px">No tienes avisos.</div>'}</div>` : ''}</div>`; };

  const SNAP = 15, MIN_LEN = 15, DAY_START = HOUR_FROM * 60, DAY_END = HOUR_TO * 60;
  let drag = null, dropPreview = null, suppressClick = false;
  const snap = m => Math.round(m / SNAP) * SNAP;
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  const minAt = (body, y) => DAY_START + (y - body.getBoundingClientRect().top) / HOUR_PX * 60;
  const topAt = minute => (minute - DAY_START) / 60 * HOUR_PX;
  const colAt = x => [...document.querySelectorAll('.cal-col')].find(column => { const rect = column.getBoundingClientRect(); return x >= rect.left && x < rect.right; });

  function showPreview(column, start, end, className = 'cal-selection-draft') {
    if (!dropPreview || dropPreview.parentElement !== column || dropPreview.className !== className) {
      dropPreview?.remove();
      dropPreview = document.createElement('div');
      dropPreview.className = className;
      column.append(dropPreview);
    }
    dropPreview.style.top = `${topAt(start)}px`;
    dropPreview.style.height = `${Math.max(4, topAt(end) - topAt(start))}px`;
  }

  function removePreview() {
    dropPreview?.remove();
    dropPreview = null;
  }

  function onDown(event) {
    if (event.button !== 0) return;
    const body = event.target.closest('.cal-body[data-can="1"]');
    if (!body) return;
    const assignmentElement = event.target.closest('.cal-assignment');
    if (assignmentElement) {
      const shift = H().byId(DB.shifts, Number(assignmentElement.dataset.id));
      const assignmentIndex = Number(assignmentElement.dataset.i);
      const interval = shift && assignmentIntervals(shift).find(item => item.index === assignmentIndex);
      if (!shift || !interval) return;
      drag = {
        mode: event.target.closest('.cal-assignment-edge')?.dataset.edge || 'move',
        element: assignmentElement,
        shift,
        assignmentIndex,
        assignment: interval.assignment,
        start0: interval.start,
        end0: interval.end,
        start: interval.start,
        end: interval.end,
        sx: event.clientX,
        sy: event.clientY,
        moved: false,
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp, { once: true });
      return;
    }
    const column = event.target.closest('.cal-col');
    if (!column || column.classList.contains('off')) return;
    const at = clamp(snap(minAt(body, event.clientY)), DAY_START, DAY_END - SNAP);
    const shift = findShiftAt(body.dataset.store, body.dataset.c, column.dataset.date, at);
    const gap = shift && availableRangeFor(ctx.S, shift, at);
    if (!shift || !gap) return;
    drag = { mode: 'selection', body, column, shift, date: column.dataset.date, gap, anchor: at, start: gap.start, end: gap.end, sx: event.clientX, sy: event.clientY, moved: false };
    showPreview(column, gap.start, gap.end);
    event.preventDefault();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  }

  function onMove(event) {
    const currentDrag = drag;
    if (!currentDrag) return;
    if (!currentDrag.moved && Math.abs(event.clientY - currentDrag.sy) < 4 && Math.abs(event.clientX - currentDrag.sx) < 4) return;
    if (currentDrag.mode !== 'selection') {
      const d = currentDrag;
      d.moved = true;
      event.preventDefault();
      d.element.classList.add('dragging');
      const parent = d.assignment.forGroup ? d.shift.assignments[d.assignment.parentIndex] : null;
      const shiftStart = toMinutes(parent?.start || d.shift.start), shiftEnd = toMinutes(parent?.end || d.shift.end);
      const intervals = ctx.S.user.role === 'rtienda'
        ? memberIntervals(d.shift, d.assignment.parentIndex).filter(interval => interval.index !== d.assignmentIndex)
        : assignmentIntervals(d.shift).filter(interval => interval.index !== d.assignmentIndex && !interval.assignment.forGroup);
      const minute = snap(minAt(d.element.closest('.cal-body'), event.clientY));
      if (d.mode === 'move') {
        const duration = d.end0 - d.start0;
        const nextStart = clamp(d.start0 + snap((event.clientY - d.sy) / HOUR_PX * 60), shiftStart, shiftEnd - duration);
        const available = availableRangeFor(ctx.S, d.shift, nextStart, d.assignmentIndex);
        if (available && nextStart >= available.start && nextStart + duration <= available.end) {
          d.start = nextStart;
          d.end = nextStart + duration;
        }
      } else if (d.mode === 'top') {
        const previousEnd = intervals.filter(interval => interval.end <= d.start0).reduce((latest, interval) => Math.max(latest, interval.end), shiftStart);
        d.start = clamp(minute, previousEnd, d.end0 - MIN_LEN);
      } else {
        const nextStart = intervals.filter(interval => interval.start >= d.end0).reduce((earliest, interval) => Math.min(earliest, interval.start), shiftEnd);
        d.end = clamp(minute, d.start0 + MIN_LEN, nextStart);
      }
      d.element.style.top = `${topAt(d.start)}px`;
      d.element.style.height = `${topAt(d.end) - topAt(d.start)}px`;
      const time = d.element.querySelector('.cal-assignment-time');
      if (time) time.textContent = `${minToStr(d.start)}–${minToStr(d.end)}`;
      return;
    }
    const column = colAt(event.clientX);
    if (!column || column.dataset.date !== currentDrag.date) return;
    const d = currentDrag;
    d.moved = true;
    const current = clamp(snap(minAt(d.body, event.clientY)), d.gap.start, d.gap.end);
    d.start = Math.min(d.anchor, current);
    d.end = Math.max(d.anchor, current);
    if (d.end - d.start < MIN_LEN) {
      if (current >= d.anchor) d.end = Math.min(d.gap.end, d.start + MIN_LEN);
      else d.start = Math.max(d.gap.start, d.end - MIN_LEN);
    }
    showPreview(d.column, d.start, d.end);
  }

  function onUp() {
    window.removeEventListener('pointermove', onMove);
    const selection = drag;
    drag = null;
    if (selection?.mode !== 'selection') {
      if (!selection) return;
      selection.element.classList.remove('dragging');
      if (!selection.moved) return;
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 300);
      if (selection.start === selection.start0 && selection.end === selection.end0) return ctx.render();
      const shift = selection.shift;
      assignmentIntervals(shift).forEach(interval => {
        const assignment = interval.assignment;
        assignment.start ||= minToStr(interval.start);
        assignment.end ||= minToStr(interval.end);
      });
      const assignment = shift.assignments[selection.assignmentIndex];
      Object.assign(assignment, { start: minToStr(selection.start), end: minToStr(selection.end) });
      const count = notify(ctx.S, shift, `${H().asgText(assignment)} actualizado en ${shiftLabel(shift)} · ${minToStr(selection.start)}–${minToStr(selection.end)}`);
      ctx.render();
      toast(`Asignación actualizada · ${count} avisos enviados`);
      return;
    }
    removePreview();
    if (!selection) return;
    if (selection.moved) {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 300);
    } else {
      selection.start = selection.gap.start;
      selection.end = selection.gap.end;
    }
    if (selection.end - selection.start < MIN_LEN) return;
    ctx.S.f.assignmentSelection = {
      shiftId: selection.shift.id,
      date: selection.date,
      start: minToStr(selection.start),
      end: minToStr(selection.end),
      ...(selection.gap.parentIndex === undefined ? {} : { parentIndex: selection.gap.parentIndex }),
    };
    ctx.S.f.sel = selection.shift.id;
    ctx.render();
  }

  document.addEventListener('dragover', event => {
    const body = event.target.closest?.('.cal-body[data-can="1"]');
    const column = event.target.closest?.('.cal-col');
    if (!body || !column || column.classList.contains('off')) return;
    const at = clamp(snap(minAt(body, event.clientY)), DAY_START, DAY_END - SNAP);
    const shift = findShiftAt(body.dataset.store, body.dataset.c, column.dataset.date, at);
    const gap = shift && availableRangeFor(ctx.S, shift, at);
    if (!gap) return removePreview();
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    showPreview(column, gap.start, gap.end, 'cal-drop-preview');
  });

  document.addEventListener('drop', event => {
    const body = event.target.closest?.('.cal-body[data-can="1"]');
    const column = event.target.closest?.('.cal-col');
    if (!body || !column || column.classList.contains('off')) return;
    const at = clamp(snap(minAt(body, event.clientY)), DAY_START, DAY_END - SNAP);
    const shift = findShiftAt(body.dataset.store, body.dataset.c, column.dataset.date, at);
    const gap = shift && availableRangeFor(ctx.S, shift, at);
    if (!gap) return;
    event.preventDefault();
    let candidate;
    try { candidate = JSON.parse(event.dataTransfer.getData('text/plain') || '{}'); } catch { candidate = null; }
    removePreview();
    if (candidate?.kind && candidate.ref) assignCandidate(ctx.S, candidate.kind, candidate.ref, { shiftId: shift.id, date: column.dataset.date, start: minToStr(gap.start), end: minToStr(gap.end), ...(gap.parentIndex === undefined ? {} : { parentIndex: gap.parentIndex }) }, ctx.render);
  });

  document.addEventListener('dragend', removePreview);
  document.addEventListener('click', event => {
    if (!event.target.closest?.('.assignment-actions-popover, .cal-assignment')) document.querySelector('.assignment-actions-popover')?.remove();
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') document.querySelector('.assignment-actions-popover')?.remove();
  });
  window.addEventListener('click', event => { if (suppressClick) { event.stopPropagation(); event.preventDefault(); } }, true);
  document.addEventListener('pointerdown', onDown);

  function bind(S, render) { ctx.S = S; ctx.render = render; }

  return { view, actions, bell, notify, leadersOf, shiftLabel, bind };
})();
