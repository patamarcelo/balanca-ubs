import { Accordion, AccordionSummary, AccordionDetails, Chip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';

import ExpandMoreIcon from '@mui/icons-material/ExpandMore';

import { parseArea } from './partial-area';

const ComplementAreasTable = ({ aps, areas, setAreas, error }) => {
    if (!aps.length) return null;

    return (
        <Accordion
            disableGutters
            elevation={0}
            TransitionProps={{ unmountOnExit: true }}
            sx={{
                my: 2, mx: '20px', maxWidth: 750,
                border: '1px solid', borderColor: error ? 'error.main' : 'divider',
                borderRadius: '12px !important', overflow: 'hidden',
                '&:before': { display: 'none' },
            }}
        >
            <AccordionSummary
                expandIcon={<ExpandMoreIcon />}
                sx={{ bgcolor: 'action.hover', '& .MuiAccordionSummary-content': { alignItems: 'center', gap: 2 } }}
            >
                <Typography sx={{ fontWeight: 600 }}>Solicitar complemento de produtos</Typography>
                {aps.some((ap) => Number.isFinite(parseArea(areas[ap])) && parseArea(areas[ap]) > 0) &&
                    <Chip label="Complemento ativo" size="small" color="success" variant="outlined" />}
            </AccordionSummary>
            <AccordionDetails sx={{ pt: 2 }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    Informe a área apenas quando precisar de complemento. Deixe vazio para manter a quantidade original.
                </Typography>
                <TableContainer>
                    <Table
                        size="small"
                        aria-label="Áreas de complemento por AP"
                        sx={(theme) => {
                            const dark = theme.palette.mode === 'dark';
                            const header = dark ? theme.palette.grey[800] : '#eaf0f7';
                            const ink = dark ? theme.palette.text.primary : '#24384d';
                            const line = dark ? theme.palette.divider : '#d5e0ed';
                            const body = dark ? theme.palette.background.paper : '#fff';
                            const hover = dark ? theme.palette.grey[800] : '#edf4fc';
                            return {
                                '&& .MuiTableCell-root': {
                                    padding: '6px 10px !important',
                                    border: '0 !important',
                                    borderBottom: `1px solid ${line} !important`,
                                    color: `${ink} !important`,
                                    backgroundImage: 'none !important',
                                    fontSize: 13,
                                },
                                '&& .MuiTableHead-root, && .MuiTableHead-root .MuiTableRow-root, && .MuiTableCell-head': {
                                    backgroundColor: `${header} !important`,
                                    color: `${dark ? ink : '#344c66'} !important`,
                                },
                                '&& .MuiTableCell-head': {
                                    height: 38,
                                    boxSizing: 'border-box',
                                    fontWeight: 700,
                                    fontSize: 12,
                                },
                                '&& .MuiTableBody-root .MuiTableRow-root, && .MuiTableBody-root .MuiTableRow-root .MuiTableCell-root': {
                                    backgroundColor: `${body} !important`,
                                    color: `${ink} !important`,
                                },
                                '&& .MuiTableBody-root .MuiTableRow-root:hover, && .MuiTableBody-root .MuiTableRow-root:hover .MuiTableCell-root': {
                                    backgroundColor: `${hover} !important`,
                                    color: `${ink} !important`,
                                },
                            };
                        }}
                    >
                        <TableHead>
                            <TableRow>
                                <TableCell>AP</TableCell>
                                <TableCell>Área de complemento (ha)</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {aps.map((ap) => (
                                <TableRow key={ap}>
                                    <TableCell>
                                        {ap.split(' | ')[0]}
                                        {Number.isFinite(parseArea(areas[ap])) && parseArea(areas[ap]) > 0 &&
                                            ` | ${parseArea(areas[ap]).toLocaleString('pt-BR', { maximumFractionDigits: 20 })} Há`}
                                    </TableCell>
                                    <TableCell>
                                        <TextField
                                            size="small"
                                            value={areas[ap] ?? ''}
                                            onChange={(event) => {
                                                const value = event.target.value;
                                                setAreas((prev) => ({ ...prev, [ap]: value }));
                                            }}
                                            inputProps={{ inputMode: 'decimal', 'aria-label': `Área de complemento (ha) - ${ap.split(' | ')[0]}` }}
                                            error={Boolean(areas[ap] && error)}
                                            sx={{ width: 180 }}
                                        />
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableContainer>
                {error && <Typography color="error">{error}</Typography>}
            </AccordionDetails>
        </Accordion>
    );
};

export default ComplementAreasTable;
