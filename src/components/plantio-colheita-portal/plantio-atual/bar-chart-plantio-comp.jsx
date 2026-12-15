import { ResponsiveBar } from '@nivo/bar';
import { Box, Typography, useTheme } from '@mui/material';
import { tokens } from '../../../theme';
import './bar-chart.css';

const formatNumber = (value, digits = 0) => Number(value).toLocaleString('pt-BR', {
    minimumFractionDigits: digits, maximumFractionDigits: digits,
});
const ha = value => value == null ? '—' : formatNumber(value) + ' ha';
const RED = '#d9534f';
const ORANGE = '#ed963e';
const BLUE = '#4789ce';
const labels = { Planejado: 'Planejado', Realizado: 'Realizado', Necessario: 'Ritmo necessário', RitmoAtual: 'Ritmo atual (4 semanas)' };

const BarPlantioPlanner = ({ forecast }) => {
    const theme = useTheme();
    const colors = tokens(theme.palette.mode);
    const textColor = colors.textColor[100];
    const palette = { Planejado: 'rgb(233,217,164)', Realizado: colors.greenAccent[700], Necessario: RED, RitmoAtual: ORANGE };
    const { chart, average, balance, outside, undated, neededRate, totalBalance, increase, deadline, forecastEnd } = forecast;
    const indicators = [
        ['Saldo total', ha(totalBalance)],
        ['Saldo na janela', ha(balance)],
        ['Fora da janela', ha(outside)],
        ['Média semanal', average == null ? '—' : ha(average) + '/sem.'],
        ['Meta semanal necessária', balance > 0 ? ha(neededRate) + '/sem.' : '—', RED],
        ['Ritmo necessário × atual', increase == null ? '—' : (increase > 0 ? '+' : '') + formatNumber(increase, 1) + '%', increase > 0 ? RED : textColor],
        ['Encerramento planejado', deadline || '—'],
        ['Encerramento estimado', forecastEnd || '—', ORANGE],
    ];
    const keys = Object.keys(labels);
    const maxValue = Math.max(1, average || 0, ...chart.map(row => Math.max(...keys.map(key => row[key] || 0)))) * 1.12;
    const averageLayer = ({ yScale, innerWidth }) => {
        if (!(average > 0)) return null;
        const y = yScale(average);
        return (
            <g pointerEvents="none">
                <line x1={0} x2={innerWidth} y1={y} y2={y} stroke={BLUE} strokeWidth={2} strokeDasharray="7 5" />
                <rect x={Math.max(0, innerWidth - 150)} y={y - 19} width={150} height={17} rx={2} fill={BLUE} />
                <text x={innerWidth - 5} y={y - 6} textAnchor="end" fill="#fff" fontSize={11} fontWeight="bold">
                    Média: {formatNumber(average)} ha
                </text>
            </g>
        );
    };
    return (
        <Box sx={{ width: '100%', p: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', border: '1px solid', borderColor: 'divider', borderRadius: '4px', mb: 2 }}>
                {indicators.map(([label, value, color], index) => (
                    <Box key={label} sx={{ p: 1.5, borderRight: index % 4 !== 3 ? '1px solid' : 'none', borderBottom: index < 4 ? '1px solid' : 'none', borderColor: 'divider' }}>
                        <Typography variant="body2" color="text.secondary">{label}</Typography>
                        <Typography variant="h5" fontWeight={700} sx={{ color: color || textColor }}>{value}</Typography>
                    </Box>
                ))}
            </Box>
            {(undated > 0 || forecast.unmatchedArea > 0 || forecast.undatedExecuted > 0 || forecast.unplotted > 0 || forecast.historyWeeks < 4 || (balance > 0 && !(average > 0))) && (
                <Box sx={{ mb: 1, color: 'text.secondary' }}>
                    {undated > 0 && <Typography variant="body2">Saldo sem data prevista: {ha(undated)} (não incluído nas projeções).</Typography>}
                    {forecast.unmatchedArea > 0 && <Typography variant="body2">Atenção: {ha(forecast.unmatchedArea)} de extratos sem vínculo inequívoco com o planejamento; o saldo estimado pode divergir.</Typography>}
                    {forecast.undatedExecuted > 0 && <Typography variant="body2">Extratos sem data válida: {ha(forecast.undatedExecuted)} (não incluídos nos cálculos).</Typography>}
                    {forecast.historyWeeks < 4 && <Typography variant="body2">Histórico disponível: {forecast.historyWeeks} de 4 semanas completas.</Typography>}
                    {balance > 0 && !(average > 0) && <Typography variant="body2">Sem ritmo executado suficiente para estimar o encerramento.</Typography>}
                    {forecast.unplotted > 0 && <Typography variant="body2">Projeção laranja limitada a 52 semanas no gráfico; saldo após esse horizonte: {ha(forecast.unplotted)}.</Typography>}
                </Box>
            )}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3, alignItems: 'center', mb: 1 }}>
                {keys.map(key => (
                    <Box key={key} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Box sx={{ width: 14, height: 14, bgcolor: palette[key] }} />
                        <Typography variant="body2" fontWeight={600}>{labels[key]}</Typography>
                    </Box>
                ))}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                    <Box sx={{ width: 20, borderTop: '2px dashed ' + BLUE }} />
                    <Typography variant="body2" fontWeight={600}>Média do realizado</Typography>
                </Box>
            </Box>
            <Typography variant="caption" color="text.secondary">Projeções alternativas, em hectares restantes; semana atual proporcional aos dias restantes (incluindo hoje). Intervalos superiores a 14 dias separam a janela principal.</Typography>
            <Box sx={{ width: '100%', overflowX: 'auto' }}>
                <Box sx={{ height: 400, minWidth: Math.max(1500, chart.length * 100 + 120), width: '100%' }}>
                    <ResponsiveBar
                        data={chart}
                        keys={keys}
                        indexBy="week"
                        margin={{ top: 35, right: 22, bottom: 65, left: 95 }}
                        padding={0.17}
                        innerPadding={2}
                        groupMode="grouped"
                        maxValue={maxValue}
                        colors={({ id }) => palette[id]}
                        axisBottom={{
                            tickSize: 5, tickPadding: 5, legend: 'Semanal', legendPosition: 'middle', legendOffset: 48,
                            renderTick: tick => (
                                <g transform={`translate(${tick.x},${tick.y + 16})`}>
                                    <text textAnchor="middle" fontSize={12} fontWeight="bold" fill={tick.value === forecast.currentWeek ? BLUE : textColor}>
                                        {tick.value.split(' - ')[0]}
                                    </text>
                                </g>
                            ),
                        }}
                        axisLeft={{ tickSize: 5, tickPadding: 5, legend: 'Área (ha)', legendPosition: 'middle', legendOffset: -65, format: value => formatNumber(value) }}
                        theme={{
                            axis: { ticks: { text: { fill: textColor, fontSize: 12 } }, legend: { text: { fill: textColor, fontSize: 14, fontWeight: 'bold' } } },
                            labels: { text: { fontSize: 11, fontWeight: 'bold' } },
                            grid: { line: { stroke: theme.palette.divider } },
                        }}
                        label={d => d.value > 0 ? formatNumber(d.value) : ''}
                        labelSkipWidth={14}
                        labelSkipHeight={14}
                        labelTextColor="#252525"
                        layers={['grid', 'axes', 'bars', averageLayer]}
                        animate={false}
                        tooltip={({ id, value, indexValue }) => (
                            <Box sx={{ bgcolor: '#222', color: '#fff', p: 1.5, borderRadius: '4px' }}>
                                <strong>{labels[id]}:</strong> {formatNumber(value, 2)} ha<br />
                                <strong>Semana:</strong> {indexValue}
                            </Box>
                        )}
                    />
                </Box>
            </Box>
        </Box>
    );
};

export default BarPlantioPlanner;
