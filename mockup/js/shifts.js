/* Turnos: calendario semanal por tienda, listado de tiendas, edición de turnos y avisos. */
window.Shifts = (() => {
  const { esc, icon, badge, btn, progress, empty, pageHead, searchBox, filterSelect, viewToggle, subTabs, filterTabs, resultCount, dataBar, fmtDate, modal, toast, close } = UI;
  const H = () => Views.helpers;
  const HOUR_FROM = 8, HOUR_TO = 22, HOUR_PX = 44;
  const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const CALENDAR_VIEWS = [['week', 'Semana'], ['three-days', '3 días'], ['campaign', 'Días de campaña']];
  const toMinutes = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
  const addDays = (date, n) => { const d = new Date(date + 'T12:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const weekOf = date => { const d = new Date(date + 'T12:00'), shift = (d.getDay() + 6) % 7; return Array.from({ length: 7 }, (_, i) => addDays(date, i - shift)); };
  const campaignDates = campaign => [...new Set([...campaign.days, ...campaign.exceptions.map(exception => exception.date)])].sort();
  const over = s => H().filled(s) - s.capacity;
  const DEMO_TODAY = '2026-11-12';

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

  function calendarToolbar(mode, periods, days, dates, storePickerBtn = '') {
    const currentLabel = CALENDAR_VIEWS.find(([value]) => value === mode)[1];
    const currentPeriod = periods.indexOf(days);
    const todayTarget = dates.find(date => date >= DEMO_TODAY) || dates.at(-1);
    const showingToday = days.includes(todayTarget);
    return `<div class="toolbar data-bar calendar-toolbar">
      ${storePickerBtn}
      <button type="button" class="btn sm" data-act="calendar-step" data-date="${todayTarget}" data-direction="today" ${showingToday ? 'disabled' : ''} title="Ir al próximo día de voluntariado">Hoy</button>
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
    const camps = DB.campaigns.filter(c => c.status !== 'Finalizada'), c = H().byId(DB.campaigns, S.f.campaign) || H().activeCampaign();
    const stores = H().scope.stores(S).filter(st => DB.shifts.some(s => s.campaign === c.id && s.store === st.id));
    const tab = ['tiendas', 'turnos'].includes(S.f.tab) ? S.f.tab : 'calendario';
    const head = pageHead('Turnos', H().scope.shifts(S, c.id).length, H().exportBtn('shifts'));
    const tabs = filterTabs('tab', tab, [['calendario', 'Calendario por tienda'], ['turnos', 'Listado de turnos'], ['tiendas', 'Listado de tiendas']]);
    return head + tabs + `<div class="fade-in shifts-body">${tab === 'tiendas' ? storeList(S, c, stores) : tab === 'turnos' && S.f.group ? groupShiftList(S, c) : calendar(S, c, stores)}</div>`;
  }

  function groupShiftList(S, campaign) {
    const group = H().scope.groups(S).find(item => String(item.id) === String(S.f.group));
    if (!group) return `<div class="card">${empty('Grupo no disponible', 'No tienes acceso a este grupo.')}</div>`;
    const shifts = H().scope.shifts(S, campaign.id).filter(shift => shift.assignments.some(assignment => assignment.kind === 'group' && assignment.group === group.id)).sort((first, second) => (first.date + first.start).localeCompare(second.date + second.start));
    const rows = shifts.map(shift => `<button type="button" class="shift-list-row ${S.f.sel === shift.id ? 'selected' : ''}" data-act="shift-open" data-id="${shift.id}" aria-pressed="${S.f.sel === shift.id}"><span><b>${fmtDate(shift.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${shift.start}–${shift.end}</b><span class="small muted shift-list-assignments">${esc(H().byId(DB.stores, shift.store)?.name || 'Tienda no disponible')}</span></span><span class="shift-list-status"><span class="small">${H().filled(shift)}/${shift.capacity} personas</span>${badge(over(shift) > 0 ? 'Supera la capacidad' : H().coverage(shift), over(shift) > 0 ? 'shift-over' : ({ 'Sin cubrir': 'danger', Parcial: 'warn', Cubierto: 'ok' })[H().coverage(shift)])}</span></button>`).join('');
    return `<div class="split"><div class="card"><div class="toolbar data-bar"><span>Grupo: <b>${esc(group.code)}</b></span><span class="spacer"></span>${btn('Quitar filtro', { size: 'sm', act: 'filter', data: 'data-k="group" data-v=""' })}</div>${rows || empty('Sin turnos asignados', 'Este grupo no tiene turnos en la campaña actual.')}</div>${sidePanel(S, campaign, shifts)}</div>`;
  }

  function storeList(S, c, stores) {
    const q = (S.f.q || '').toLowerCase(), zf = S.f.zone || '', cov = S.f.cov || 'Todos';
    const rows = stores.map(st => { const sh = H().scope.shifts(S, c.id).filter(s => s.store === st.id), stt = H().stats(sh);
      return { st, sh, stt, overs: sh.filter(s => over(s) > 0).length, reps: DB.reports.filter(r => !r.solved_by && sh.some(s => s.id === r.shift)).length }; })
      .filter(r => r.st.name.toLowerCase().includes(q) && (!zf || String(r.st.zone) === zf)
        && (cov === 'Todos' || (cov === 'Por cubrir' ? r.stt.uncovered : cov === 'Sobrecupo' ? r.overs : !r.stt.uncovered)));
    const zones = H().scope.stores(S).map(s => s.zone).filter((z, i, a) => z && a.indexOf(z) === i);
    return `<div class="card">${dataBar(searchBox('q', 'Buscar tienda…', S.f.q || '') + filterSelect('zone', 'Todas las zonas', zones.map(z => [z, H().zone(z).name]), zf) + filterSelect('cov', 'Toda la cobertura', ['Por cubrir', 'Sobrecupo', 'Cubiertas'].map(x => [x, x]), cov === 'Todos' ? '' : cov), resultCount(rows.length, stores.length))}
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

  /* Panel derecho de la vista dividida: candidatos compatibles con el turno seleccionado; se arrastran al turno o se asignan con un clic */
  function sidePanel(S, c, sh) {
    const s = sh.find(x => x.id === S.f.sel);
    if (!s) return `<aside class="card card-pad side-pick"><h3>Asignar</h3><p class="small muted">Selecciona un turno para ver los grupos y voluntarios disponibles en esa franja.</p></aside>`;
    const busy = (pred) => DB.shifts.some(x => x.date === s.date && x.start < s.end && s.start < x.end && x.assignments.some(pred));
    const q = (S.f.pq || '').toLowerCase(), canEdit = H().can(S, 'shifts.assign');
    const groups = H().scope.groups(S).filter(g => !g.archived && !busy(a => a.kind === 'group' && a.group === g.id) && (g.code.toLowerCase().includes(q) || (H().byId(DB.collabs, g.collab)?.name || '').toLowerCase().includes(q)));
    const vols = H().scope.volunteers(S).filter(v => !v.blocked && !busy(a => a.kind === 'vol' && a.vol === v.id) && H().vName(v).toLowerCase().includes(q));
    const kindFilter = ['group', 'vol'].includes(S.f.pk) ? S.f.pk : 'all';
    const collabName = id => H().byId(DB.collabs, id)?.name || '';
    const assigned = s.assignments.map((a, index) => {
      const group = a.kind === 'group' ? H().byId(DB.groups, a.group) : null;
      const sub = a.kind === 'group' ? `${esc(collabName(group?.collab))} · van ${H().asgPeople(a)} de ${H().gsize(group)}${a.people && !a.members ? ' · falta elegir quién va' : ''}` : a.kind === 'collab' ? `Entidad sin grupos · ${H().asgPeople(a)} personas` : esc(collabName(H().byId(DB.volunteers, a.vol)?.collab) || 'Voluntario');
      return `<div class="assigned-item">${H().asgIcon(a)}<div class="assigned-text"><b class="small">${esc(H().asgText(a))}</b><div class="small muted">${sub}</div></div>${canEdit ? btn('', { kind: 'ghost danger', size: 'sm', icon: 'x', act: 'unassign', data: `data-id="${s.id}" data-i="${index}"`, title: 'Quitar del turno' }) : ''}</div>`;
    }).join('');
    const candidates = [
      ...(kindFilter === 'vol' ? [] : groups.map(g => ({ kind: 'group', ref: g.id, title: g.code, sub: `${esc(collabName(g.collab))} · ${H().gsize(g)} personas` }))),
      ...(kindFilter === 'group' ? [] : vols.map(v => ({ kind: 'vol', ref: v.id, title: H().vName(v), sub: `Voluntario · ${esc(collabName(v.collab) || 'sin entidad')}` }))),
    ];
    const candidateRow = c => `<div class="candidate" draggable="${canEdit}" data-drag-kind="${c.kind}" data-drag-ref="${c.ref}">${icon(c.kind === 'group' ? 'users' : 'user')}<div class="assigned-text"><b class="small">${esc(c.title)}</b><div class="small muted">${c.sub}</div></div>${canEdit ? btn('Asignar', { size: 'sm', act: 'do-assign', data: `data-id="${s.id}" data-kind="${c.kind}" data-ref="${c.ref}"` }) : ''}</div>`;
    return `<aside class="card card-pad side-pick"><div class="row"><div><div class="small muted">Turno seleccionado</div><h3 style="margin:0">${fmtDate(s.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${s.start}–${s.end}</h3></div><span class="spacer"></span>${btn('', { kind: 'ghost', size: 'sm', icon: 'expand', act: 'shift-detail', data: `data-id="${s.id}"`, title: 'Editar turno' })}</div>
      <div class="side-section"><div class="row"><b class="small">Asignados</b><span class="spacer"></span><span class="small muted">${H().filled(s)} de ${s.capacity} personas</span></div>
        <div style="margin:6px 0 8px">${progress(Math.min(100, H().filled(s) / s.capacity * 100), H().filled(s) > s.capacity ? 'warn' : H().filled(s) >= s.capacity ? 'ok' : H().filled(s) ? 'warn' : 'danger')}</div>
        ${assigned || '<p class="small muted" style="margin:0">Nadie asignado todavía.</p>'}</div>
      ${canEdit ? `<div class="side-section"><div class="row"><b class="small">Disponibles en esta franja</b><span class="spacer"></span><span class="small muted">${candidates.length}</span></div>
        <input class="input" aria-label="Buscar por nombre, grupo o entidad" placeholder="Buscar por nombre, grupo o entidad…" data-filter="pq" value="${esc(S.f.pq || '')}">
        <div class="seg" style="align-self:flex-start">${[['all', 'Todos'], ['group', 'Grupos'], ['vol', 'Voluntarios']].map(([k, l]) => `<button class="${kindFilter === k ? 'active' : ''}" data-act="filter" data-k="pk" data-v="${k}">${l}</button>`).join('')}</div>
        <div class="candidate-list">${candidates.map(candidateRow).join('') || '<p class="small muted">No hay nadie libre que coincida.</p>'}</div></div>` : ''}</aside>`;
  }
  /* Arrastrar candidatos del panel a un turno del calendario */
  document.addEventListener('dragstart', e => { const el = e.target.closest?.('[data-drag-kind]'); if (el) e.dataTransfer.setData('text/plain', JSON.stringify({ kind: el.dataset.dragKind, ref: el.dataset.dragRef })); });
  document.addEventListener('dragover', e => { if (e.target.closest?.('.cal-shift')) e.preventDefault(); });
  document.addEventListener('drop', e => { const t = e.target.closest?.('.cal-shift'); if (!t) return; e.preventDefault();
    const d = JSON.parse(e.dataTransfer.getData('text/plain') || '{}'); const tmp = Object.assign(document.createElement('div'), { hidden: true }); tmp.dataset.act = 'do-assign'; tmp.dataset.id = t.dataset.id; tmp.dataset.kind = d.kind; tmp.dataset.ref = d.ref; document.body.append(tmp); tmp.click(); tmp.remove(); });

  function shiftList(days, shifts, state, store, campaign, canEdit, hoursOf) {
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
    const filters = `<div class="toolbar data-bar shift-list-filters"><button type="button" class="btn sm store-picker-trigger" data-act="store-picker" aria-haspopup="dialog">${icon('store')}<span>${esc(store.name)}</span>${icon('chev')}</button><label>Grupo <input class="input" type="search" list="shift-filter-groups" data-filter="listGroup" value="${esc(state.f.listGroup || '')}" placeholder="Buscar grupo…" autocomplete="off"></label><datalist id="shift-filter-groups">${groups.map(group => `<option value="${esc(group.code)}"></option>`).join('')}</datalist><label>Persona <input class="input" type="search" list="shift-filter-volunteers" data-filter="listVolunteer" value="${esc(state.f.listVolunteer || '')}" placeholder="Buscar persona…" autocomplete="off"></label><datalist id="shift-filter-volunteers">${volunteers.map(volunteer => `<option value="${esc(H().vName(volunteer))}"></option>`).join('')}</datalist></div>`;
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

  function calendar(S, c, stores) {
    if (!stores.length) return `<div class="card">${empty('Sin tiendas', 'No hay tiendas con turnos en tu ámbito para esta campaña.')}</div>`;
    const st = stores.find(x => String(x.id) === String(S.f.store)) || stores[0];
    const assigningGroup = H().scope.groups(S).find(group => String(group.id) === S.f.assignGroup);
    const dates = campaignDates(c);
    if (!dates.length) return `<div class="card">${empty('Sin fechas de voluntariado', 'La campaña todavía no tiene días de voluntariado.')}</div>`;
    const mode = S.f.tab === 'turnos' ? 'list' : S.f.calendarView || 'week';
    const periods = calendarPeriods(dates, mode);
    const days = periods.find(period => period.includes(S.f.calendarDate)) || periods[0];
    const sh = H().scope.shifts(S, c.id).filter(s => s.store === st.id), canEdit = H().can(S, 'shifts.assign') && c.status !== 'Finalizada';
    /* Tramos de apertura de una fecha: las excepciones sustituyen al horario semanal. Sin tramos = cerrada. */
    const hoursOf = date => { const exc = DB.scheduleExceptions.filter(e => e.store === st.id && e.date === date); if (exc.length) return exc.some(e => e.closed) ? null : exc;
      const wd = (new Date(date + 'T12:00').getDay() + 6) % 7 + 1, t = DB.schedules.filter(h => h.store === st.id && h.week_day === wd); return t.length ? t : null; };
    const top = t => (toMinutes(t) - HOUR_FROM * 60) / ((HOUR_TO - HOUR_FROM) * 60) * 100;
    const block = s => { const o = over(s), tone = o > 0 ? 'over' : ({ 'Sin cubrir': 'low', Parcial: 'part', Cubierto: 'full' })[H().coverage(s)];
      const height = top(s.end) - top(s.start), heightPx = height / 100 * (HOUR_TO - HOUR_FROM) * HOUR_PX;
      const rows = Math.max(0, Math.floor((heightPx - 36) / 18));
      const visible = rows;
      const remaining = s.assignments.length - visible;
      const names = s.assignments.slice(0, visible).map(a => `<div class="cal-asg-item">${esc(H().asgText(a))}${a.kind !== 'vol' ? ` (${H().asgPeople(a)})` : ''}${a.kind === 'group' && a.people && !a.members ? ' · falta elegir' : ''}</div>`).join('');
      const status = o > 0 ? 'Supera la capacidad' : H().coverage(s);
      return `<div class="cal-shift ${tone} ${S.f.sel === s.id ? 'selected' : ''}" style="top:${top(s.start)}%;height:${height}%" data-act="shift-open" data-id="${s.id}" title="${status}${remaining ? ` · ${remaining} asignaciones más; abre el turno para verlas` : ''}">
        ${canEdit ? '<i class="cal-grip top" data-grip="top"></i><i class="cal-grip bottom" data-grip="bottom"></i>' : ''}
        <div class="row small"><b>${s.start}–${s.end}</b><span class="spacer"></span>${H().filled(s)}/${s.capacity}${o > 0 ? ' ' + icon('alert') : ''}</div>
        <div class="small cal-asg">${names}${!s.assignments.length && rows ? '<div class="cal-asg-item">Sin asignar</div>' : ''}</div></div>`; };
    const col = date => { const on = dates.includes(date), hrs = on && hoursOf(date);
      return `<div class="cal-col ${on ? '' : 'off'}" data-date="${date}">${on && hrs ? hrs.map(h => `<div class="cal-open" style="top:${top(h.open)}%;height:${top(h.close) - top(h.open)}%"></div>`).join('') : ''}
        ${on && !hrs ? '<div class="cal-note small">Tienda cerrada</div>' : ''}${!on ? '<div class="cal-note small">Sin voluntariado</div>' : ''}
        ${sh.filter(s => s.date === date).map(block).join('')}</div>`; };
    const storePickerBtn = `<button type="button" class="btn sm store-picker-trigger" data-act="store-picker" aria-haspopup="dialog">${icon('store')}<span>${esc(st.name)}</span>${icon('chev')}</button>`;
    return `${assigningGroup ? `<div class="card card-pad small" style="margin-bottom:12px">Selecciona una tienda y un turno para asignar el grupo <b>${esc(assigningGroup.code)}</b>. El grupo aparecerá en el panel si está disponible.</div>` : ''}
      <div class="split shifts-fill"><div class="shifts-main"><div class="card calendar-card">${mode === 'list' ? shiftList(days, sh, S, st, c, canEdit, hoursOf) : `${calendarToolbar(mode, periods, days, dates, storePickerBtn)}<div class="cal" style="--calendar-days:${days.length}"><div class="cal-head"><div></div>${days.map(d => `<div class="cal-day ${dates.includes(d) ? '' : 'off'}"><b>${WEEKDAYS[(new Date(d + 'T12:00').getDay() + 6) % 7]} ${fmtDate(d)}</b>${dates.includes(d) && canEdit ? btn('', { kind: 'ghost', size: 'sm', icon: 'plus', act: 'shift-new', data: `data-store="${st.id}" data-date="${d}" data-c="${c.id}"`, title: 'Nuevo turno' }) : ''}</div>`).join('')}</div>
        <div class="cal-body" data-can="${canEdit ? 1 : 0}" data-store="${st.id}" data-c="${c.id}" style="--min-height:${(HOUR_TO - HOUR_FROM) * HOUR_PX}px"><div class="cal-hours">${Array.from({ length: HOUR_TO - HOUR_FROM }, (_, i) => `<div>${String(HOUR_FROM + i).padStart(2, '0')}:00</div>`).join('')}</div>${days.map(col).join('')}</div></div>`}</div>
      ${mode === 'list' ? '' : `<div class="row wrap small muted" style="margin-top:10px;gap:14px"><span class="row"><span class="legend low"></span>Sin cubrir</span><span class="row"><span class="legend part"></span>Parcial</span><span class="row"><span class="legend full"></span>Cubierto</span><span class="row"><span class="legend over"></span>Supera la capacidad</span><span class="row"><span class="legend open"></span>Tienda abierta</span><span class="row"><span class="legend closed"></span>Tienda cerrada</span></div>`}</div>${sidePanel(S, c, sh.filter(shift => days.includes(shift.date)))}</div>`;
  }

  /* ---------- Modales ---------- */
  function shiftModal(S, id) {
    const s = H().byId(DB.shifts, id), st = H().byId(DB.stores, s.store), f = H().filled(s), o = over(s), canEdit = H().can(S, 'shifts.assign') && H().byId(DB.campaigns, s.campaign)?.status !== 'Finalizada';
    modal(`${esc(st.name)}`, `<div class="small muted" style="margin-top:-8px;margin-bottom:12px">${fmtDate(s.date, { weekday: 'long', day: 'numeric', month: 'long' })} · ${H().R.zone(st.zone)}</div>
      <h3 style="margin:0 0 8px">Turno</h3>
      <div class="form-grid"><div class="field"><label>Inicio</label><input class="input" type="time" id="sh-start" value="${s.start}" ${canEdit ? '' : 'disabled'}></div><div class="field"><label>Fin</label><input class="input" type="time" id="sh-end" value="${s.end}" ${canEdit ? '' : 'disabled'}></div>
        <div class="field"><label>Capacidad</label><input class="input" type="number" min="1" id="sh-cap" value="${s.capacity}" ${canEdit ? '' : 'disabled'}></div></div>
      ${o > 0 ? `<div class="card card-pad small" style="margin-top:10px;background:var(--warn-bg);border-color:transparent">${icon('alert')} Supera la capacidad en <b>${o}</b>. Ajusta cuántas personas van de cada grupo o reparte el resto en otro turno. El responsable del colaborador decide quién va; al líder le llega cuántos van.</div>` : ''}
      <hr style="border:0;border-top:1px solid var(--border);margin:20px 0 16px">
      <div class="row"><h3 style="margin:0">Asignaciones</h3><span class="spacer"></span><span class="small muted">${f} de ${s.capacity} personas</span>${canEdit ? btn('Asignar', { size: 'sm', icon: 'plus', act: 'assign', data: `data-id="${s.id}"` }) : ''}</div>
      <div style="margin:8px 0 10px">${progress(Math.min(100, f / s.capacity * 100), o > 0 ? 'warn' : f >= s.capacity ? 'ok' : f ? 'warn' : 'danger')}</div>
      ${s.assignments.length ? s.assignments.map((a, i) => `<div class="list-item">${H().asgIcon(a)}<div style="flex:1"><b class="small">${esc(H().asgText(a))}</b><div class="small muted">${a.kind === 'group' ? `Grupo de ${H().gsize(H().byId(DB.groups, a.group))} personas${a.people ? (a.members ? ` · elegidos: ${a.members.length}` : ' · <b style="color:var(--warn)">falta elegir quién va</b>') : ''}` : a.kind === 'collab' ? 'Entidad sin grupos' : 'Voluntario'}</div></div>
        ${a.kind === 'group' && a.people && S.user.role === 'rcol' && H().byId(DB.groups, a.group)?.collab === S.user.collab ? btn(a.members ? 'Cambiar' : 'Elegir', { size: 'sm', act: 'nominate', data: `data-id="${s.id}" data-i="${i}"` }) : ''}${a.kind !== 'vol' ? `<label class="row small">Van <input class="input inline" style="width:64px" type="number" min="1" data-people="${i}" value="${H().asgPeople(a)}" ${canEdit ? '' : 'disabled'}></label>` : ''}
        ${canEdit ? btn('', { kind: 'ghost danger', size: 'sm', icon: 'x', act: 'shift-unassign', data: `data-id="${s.id}" data-i="${i}"`, title: 'Quitar' }) : ''}</div>`).join('') : '<div class="small muted">Sin asignar.</div>'}`,
      (canEdit ? btn('Eliminar turno', { kind: 'ghost danger', act: 'shift-delete', data: `data-id="${s.id}"` }) : '')
      + (H().can(S, 'incidents.manage') ? btn('Incidencia', { icon: 'alert', act: 'incident', data: `data-id="${s.id}"` }) : '')
      + (canEdit ? btn('Guardar cambios', { kind: 'primary', icon: 'check', act: 'shift-save', data: `data-id="${s.id}"` }) : btn('Cerrar', { act: 'close' })));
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
    'cal-store': d => { S.f.store = d.id; S.f.tab = 'calendario'; render(); },
    'store-picker': () => {
      const campaign = H().byId(DB.campaigns, S.f.campaign) || H().activeCampaign();
      const ids = new Set(H().scope.shifts(S, campaign.id).map(s => s.store));
      const stores = H().scope.stores(S).filter(s => ids.has(s.id));
      storePickerModal(S, campaign, stores);
    },
    'store-select': d => {
      S.f.store = String(d.id); S.f.sel = null; S.f.storePickerContext = null; close(); render();
      document.querySelector('.store-picker-trigger')?.focus();
    },
    'calendar-view': data => { S.f.calendarView = data.view; render(); document.getElementById('calendar-view-button').focus(); },
    'calendar-step': data => {
      S.f.calendarDate = data.date;
      render();
      const button = document.getElementById(`calendar-${data.direction}`);
      const nextFocus = button?.disabled ? document.querySelector('.calendar-arrows button:not(:disabled)') : button;
      (nextFocus || document.getElementById('calendar-view-button')).focus();
    },
    'shift-open': d => { S.f.sel = Number(d.id); render(); },
    'shift-detail': d => shiftModal(S, d.id),
    'shift-new': d => newShiftModal(d),
    'shift-preset': d => { const st = H().byId(DB.stores, document.querySelector('[data-act="shift-create"]').dataset.store), h = DB.schedules.find(x => x.store === st.id) || { open: '09:00', close: '21:30' };
      const [a, b] = d.v === 'morning' ? [h.open, DB.settings.morningEnd] : [DB.settings.afternoonStart, h.close]; document.getElementById('ns-start').value = a; document.getElementById('ns-end').value = b; },
    'shift-create': d => { const start = document.getElementById('ns-start').value, end = document.getElementById('ns-end').value;
      if (!start || !end || end <= start) return toast('La hora de fin debe ser posterior a la de inicio');
      DB.shifts.push({ id: Math.max(...DB.shifts.map(s => s.id)) + 1, campaign: Number(d.c), store: Number(d.store), date: d.date, slot: start < '14:00' ? 'Mañana' : 'Tarde', start, end, capacity: Number(document.getElementById('ns-cap').value) || 2, notes: '', assignments: [], editedBy: S.user.id, editedAt: 'ahora' });
      close(); render(); toast(`Turno ${start}–${end} creado`); },
    'shift-save': d => { const s = H().byId(DB.shifts, d.id), reason = '', start = document.getElementById('sh-start').value, end = document.getElementById('sh-end').value;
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

  /* ---------- Arrastre en el calendario: mover, redimensionar y crear turnos ---------- */
  const SNAP = 15, MIN_LEN = 15, DAY_START = HOUR_FROM * 60, DAY_END = HOUR_TO * 60;
  const ctx = { S: null, render: () => {} };
  let drag = null, suppressClick = false;
  const snap = m => Math.round(m / SNAP) * SNAP;
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  const minToStr = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const hourPx = body => body.getBoundingClientRect().height / (HOUR_TO - HOUR_FROM);
  const minAt = (body, y) => DAY_START + (y - body.getBoundingClientRect().top) / hourPx(body) * 60;
  const place = (el, start, end) => { el.style.top = `${(start - DAY_START) / (DAY_END - DAY_START) * 100}%`; el.style.height = `${(end - start) / (DAY_END - DAY_START) * 100}%`; el.querySelector('b').textContent = `${minToStr(start)}–${minToStr(end)}`; };
  const colAt = x => [...document.querySelectorAll('.cal-col')].find(c => { const r = c.getBoundingClientRect(); return x >= r.left && x < r.right; });

  function onDown(e) {
    if (e.button !== 0) return;
    const body = e.target.closest('.cal-body[data-can="1"]');
    if (!body) return;
    const blk = e.target.closest('.cal-shift'), grip = e.target.closest('.cal-grip'), col = e.target.closest('.cal-col');
    if (blk) {
      const s = H().byId(DB.shifts, Number(blk.dataset.id));
      drag = { mode: grip ? grip.dataset.grip : 'move', el: blk, s, body, date: s.date, sx: e.clientX, sy: e.clientY, moved: false,
        start0: toMinutes(s.start), end0: toMinutes(s.end), start: toMinutes(s.start), end: toMinutes(s.end) };
    } else if (col && !col.classList.contains('off')) {
      const at = clamp(snap(minAt(body, e.clientY)), DAY_START, DAY_END), el = document.createElement('div');
      el.className = 'cal-shift cal-draft'; el.innerHTML = '<b></b>'; col.appendChild(el);
      drag = { mode: 'create', el, body, date: col.dataset.date, anchor: at, start: at, end: at, sx: e.clientX, sy: e.clientY, moved: false };
    } else return;
    e.preventDefault();
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  }

  function onMove(e) {
    const d = drag; if (!d) return;
    if (!d.moved && Math.abs(e.clientY - d.sy) < 4 && Math.abs(e.clientX - d.sx) < 4) return;
    d.moved = true;
    const total = snap((e.clientY - d.sy) / hourPx(d.body) * 60);
    if (d.mode === 'move') {
      const dur = d.end0 - d.start0;
      d.start = clamp(d.start0 + total, DAY_START, DAY_END - dur); d.end = d.start + dur;
      const col = colAt(e.clientX);
      if (col && !col.classList.contains('off') && col.dataset.date !== d.date) { d.date = col.dataset.date; col.appendChild(d.el); }
      d.el.classList.add('dragging');
    } else if (d.mode === 'top') { d.start = clamp(d.start0 + total, DAY_START, d.end0 - MIN_LEN); d.end = d.end0; d.el.classList.add('dragging'); }
    else if (d.mode === 'bottom') { d.start = d.start0; d.end = clamp(d.end0 + total, d.start0 + MIN_LEN, DAY_END); d.el.classList.add('dragging'); }
    else { const cur = clamp(snap(minAt(d.body, e.clientY)), DAY_START, DAY_END); d.start = Math.min(d.anchor, cur); d.end = Math.max(d.anchor, cur); }
    place(d.el, d.start, d.end);
  }

  function onUp() {
    window.removeEventListener('pointermove', onMove);
    const d = drag; drag = null;
    if (!d || !d.moved) { if (d?.mode === 'create') d.el.remove(); return; }
    suppressClick = true; setTimeout(() => { suppressClick = false; }, 300);
    if (d.mode === 'create') {
      d.el.remove();
      if (d.end - d.start >= MIN_LEN) newShiftModal({ store: d.body.dataset.store, date: d.date, c: d.body.dataset.c, start: minToStr(d.start), end: minToStr(d.end) });
      return;
    }
    const s = d.s, start = minToStr(d.start), end = minToStr(d.end);
    if (start === s.start && end === s.end && d.date === s.date) return ctx.render();
    const before = shiftLabel(s);
    Object.assign(s, { date: d.date, start, end, slot: start < '14:00' ? 'Mañana' : 'Tarde' });
    const n = notify(ctx.S, s, `Turno movido: ${before} → ${shiftLabel(s)}`, '');
    ctx.render(); toast(`Turno actualizado · ${n} avisos enviados`);
  }

  /* Tras un arrastre el navegador lanza un click: se ignora para no abrir el modal del turno. */
  window.addEventListener('click', e => { if (suppressClick) { e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('pointerdown', onDown);

  document.addEventListener('input', event => {
    const key = event.target.dataset?.storePickerFilter;
    if (!key || !ctx.S?.f?.storePicker) return;
    ctx.S.f.storePicker[key] = event.target.value;
    storePickerResults(ctx.S);
  });
  document.addEventListener('change', event => {
    const key = event.target.dataset?.storePickerFilter;
    if (!key || !ctx.S?.f?.storePicker) return;
    ctx.S.f.storePicker[key] = event.target.value;
    storePickerResults(ctx.S);
  });

  function bind(S, render) { ctx.S = S; ctx.render = render; }

  return { view, actions, bell, notify, leadersOf, shiftLabel, bind };
})();
