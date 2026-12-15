import { buildPlantioForecast } from './plantio-forecast';

const now = new Date(2026, 11, 15);
const planned = (date, area, id, done = false) => ({ data_prevista_plantio: date, area_planejamento_plantio: area, id_farmbox: id, finalizado_plantio: done });
const executed = (date, area, id) => ({ data_plantio: date, area_plantada: area, plantio__id_farmbox: id });
const history = [planned('2026-11-15', 420, 1, true), planned('2026-11-22', 580, 2, true), planned('2026-11-29', 720, 3, true), planned('2026-12-06', 520, 4, true)];
const logs = [executed('2026-11-15', 420, 1), executed('2026-11-22', 580, 2), executed('2026-11-29', 720, 3), executed('2026-12-06', 520, 4), executed('2026-12-15', 150, 5)];

test('splits the pending window, subtracts partial execution and projects both alternatives', () => {
    const f = buildPlantioForecast([...history, planned('2026-12-13', 650, 5), planned('2026-12-20', 700, 6), planned('2026-12-27', 700, 7), planned('2027-01-24', 500, 8)], logs, now);
    expect(f.balance).toBe(1900);
    expect(f.outside).toBe(500);
    expect(f.average).toBe(560);
    expect(f.neededRate).toBe(700);
    expect(f.deadline).toBe('02/01/2027');
    expect(f.forecastEnd).toBe('09/01/2027');
    expect(f.increase).toBeCloseTo(25);
    expect(f.chart.find(w => w.week === f.currentWeek).Necessario).toBe(500);
    expect(f.chart.reduce((s, w) => s + w.Necessario, 0)).toBeCloseTo(1900);
    expect(f.chart.reduce((s, w) => s + w.RitmoAtual, 0)).toBeCloseTo(1900);
});

test('gap of exactly 14 days remains in the window; 15 days splits it', () => {
    expect(buildPlantioForecast([planned('2026-12-15', 10, 1), planned('2026-12-29', 20, 2)], [], now).balance).toBe(30);
    expect(buildPlantioForecast([planned('2026-12-15', 10, 1), planned('2026-12-30', 20, 2)], [], now).outside).toBe(20);
});

test('zero history, finished and undated plantings', () => {
    expect(buildPlantioForecast([planned('2026-12-15', 10, 1)], [], now).forecastEnd).toBeNull();
    expect(buildPlantioForecast([planned('2026-12-15', 10, 1, true)], [], now).totalBalance).toBe(0);
    expect(buildPlantioForecast([planned(null, 10, 1)], [], now).undated).toBe(10);
});

test('includes zero weeks in the recent average and ignores the ongoing week', () => {
    const f = buildPlantioForecast([planned('2026-11-15', 1000, 1)], [executed('2026-11-15', 400, 1), executed('2026-12-15', 100, 1)], now);
    expect(f.average).toBe(100);
    expect(f.balance).toBe(500);
});

test('does not attribute ambiguous extrats or future execution to a planting', () => {
    const f = buildPlantioForecast([planned('2026-12-15', 100, 1), planned('2026-12-16', 100, 1)], [executed('2026-12-15', 20, 1), executed('2026-12-16', 100, 1)], now);
    expect(f.unmatchedArea).toBe(20);
    expect(f.balance).toBe(200);
});
