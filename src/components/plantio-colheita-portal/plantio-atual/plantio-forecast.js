 // Weekly planting forecast: date-only UTC arithmetic avoids timezone shifts.
export function buildPlantioForecast(plannedRows, executedRows, now = new Date()) {
    const DAY = 86400000;
    const date = value => {
        const m = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
        if (!m) return null;
        const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
        return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? +d : null;
    };
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const weekOf = d => d - new Date(d).getUTCDay() * DAY;
    const currentWeek = weekOf(today);
    const fmt = d => new Date(d).toISOString().slice(0, 10).split('-').reverse().join('/');
    const range = d => `${fmt(d)} - ${fmt(d + 6 * DAY)}`;
    const number = v => Number.isFinite(Number(v)) ? Number(v) : 0;
    const id = v => v == null || String(v).trim() === '' || String(v) === '0' ? null : String(v);
    const identity = (row, prefix = '') => {
        const parts = ['talhao__fazenda__nome', 'talhao__id_talhao', 'variedade__variedade', 'variedade__cultura__cultura'].map(k => row[prefix + k]);
        return parts.every(v => v != null && String(v).trim() !== '') ? JSON.stringify(parts.map(String)) : null;
    };
    const planned = plannedRows.map(row => ({ row, day: date(row.data_prevista_plantio), area: Math.max(0, number(row.area_planejamento_plantio)), executed: 0 }));
    const byId = new Map(), byIdentity = new Map(), weeks = new Map();
    const addIndex = (map, key, entry) => {
        if (key !== null) map.set(key, [...(map.get(key) || []), entry]);
    };
    const getWeek = d => {
        if (!weeks.has(d)) weeks.set(d, { week: range(d), Planejado: 0, Realizado: 0, Necessario: 0, RitmoAtual: 0 });
        return weeks.get(d);
    };
    let projected = 0, planted = 0, unmatchedArea = 0, undatedExecuted = 0;
    planned.forEach(p => {
        projected += p.area;
        addIndex(byId, id(p.row.id_farmbox), p);
        addIndex(byIdentity, identity(p.row), p);
        if (p.day !== null) getWeek(weekOf(p.day)).Planejado += p.area;
    });
    executedRows.forEach(row => {
        const d = date(row.data_plantio);
        const area = number(row.area_plantada);
        if (d === null) { undatedExecuted += Math.abs(area); return; }
        if (d > today) return;
        planted += area;
        getWeek(weekOf(d)).Realizado += area;
        const key = id(row.plantio__id_farmbox);
        const matches = key === null ? [] : byId.get(key) || [];
        const fallbackKey = identity(row, 'plantio__');
        const fallback = fallbackKey === null ? [] : byIdentity.get(fallbackKey) || [];
        const candidates = matches.length === 1 ? matches : matches.length > 1
            ? matches.filter(p => fallback.includes(p))
            : fallback.filter(p => key === null || id(p.row.id_farmbox) === null);
        if (candidates.length === 1) candidates[0].executed += area;
        else unmatchedArea += Math.abs(area);
    });
    const pending = planned.filter(p => !p.row.finalizado_plantio)
        .map(p => ({ ...p, balance: Math.max(0, p.area - p.executed) }))
        .filter(p => p.balance > 0.000001);
    const dated = pending.filter(p => p.day !== null).sort((a, b) => a.day - b.day);
    const undated = pending.filter(p => p.day === null).reduce((s, p) => s + p.balance, 0);
    let last = null, balance = 0, outside = 0, separated = false;
    dated.forEach(p => {
        // Overdue work belongs to the current window; only a future gap splits it.
        if (last !== null && p.day > today && p.day - Math.max(last, today) > 14 * DAY) separated = true;
        if (separated) outside += p.balance;
        else { balance += p.balance; last = p.day; }
    });
    const totalBalance = balance + outside + undated;
    const existing = [...weeks.keys()];
    const first = existing.length ? Math.min(...existing) : null;
    const history = [];
    for (let i = 4; i >= 1; i--) {
        const w = currentWeek - i * 7 * DAY;
        if (first !== null && w >= first) history.push(weeks.get(w)?.Realizado || 0);
    }
    const average = history.length ? Math.max(0, history.reduce((s, n) => s + n, 0) / history.length) : null;
    const deadline = last === null ? null : weekOf(Math.max(last, today)) + 6 * DAY;
    const remainingDays = deadline === null ? 0 : (deadline - today) / DAY + 1;
    const dailyTarget = remainingDays > 0 ? balance / remainingDays : 0;
    const neededRate = dailyTarget * 7;
    const daysThisWeek = (currentWeek + 6 * DAY - today) / DAY + 1;
    if (balance > 0 && deadline !== null) {
        let remaining = balance;
        for (let w = currentWeek; w <= deadline; w += 7 * DAY) {
            const days = w === currentWeek ? daysThisWeek : 7;
            const value = w + 6 * DAY === deadline ? remaining : Math.min(remaining, dailyTarget * days);
            getWeek(w).Necessario = value;
            remaining = Math.max(0, remaining - value);
        }
    }
    let forecastEnd = null, unplotted = 0;
    if (balance > 0 && average > 0) {
        const days = Math.max(1, Math.ceil(balance / (average / 7) - 1e-9));
        forecastEnd = weekOf(today + (days - 1) * DAY) + 6 * DAY;
        let remaining = balance;
        // Prevent an almost-zero rate from rendering thousands of weekly columns.
        for (let i = 0; i < 52 && remaining > 0.000001; i++) {
            const value = Math.min(remaining, average * (i === 0 ? daysThisWeek / 7 : 1));
            getWeek(currentWeek + i * 7 * DAY).RitmoAtual = value;
            remaining = Math.max(0, remaining - value);
        }
        unplotted = remaining;
    }
    const keys = [...weeks.keys()];
    const chart = [];
    if (keys.length) {
        for (let w = Math.min(...keys); w <= Math.max(...keys); w += 7 * DAY) chart.push(getWeek(w));
    }
    const plannedToDate = planned.reduce((sum, p) => sum + (p.day !== null && p.day <= currentWeek + 6 * DAY ? p.area : 0), 0);
    return {
        chart, average, historyWeeks: history.length, totalBalance, balance, outside, undated,
        neededRate, deadline: deadline === null ? null : fmt(deadline),
        forecastEnd: forecastEnd === null ? null : fmt(forecastEnd),
        increase: average > 0 && balance > 0 ? (neededRate / average - 1) * 100 : null,
        unmatchedArea, undatedExecuted, unplotted, currentWeek: range(currentWeek),
        totals: { projetado: projected, planejado: plannedToDate, plantado: planted }
    };
}
