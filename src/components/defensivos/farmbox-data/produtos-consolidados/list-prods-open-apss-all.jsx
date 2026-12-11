import { Typography, useTheme, Box, Divider, Button, CircularProgress } from "@mui/material";
import { tokens } from "../../../../theme";
import * as XLSX from "xlsx";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileExcel } from "@fortawesome/free-solid-svg-icons";

const formatNumber = (value) => Number(value).toLocaleString("pt-BR", {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
});

const OpenApsAllprodsPage = ({ filteredData = [], loading, error }) => {
    const theme = useTheme();
    const colors = tokens(theme.palette.mode);
    const rows = [...filteredData].sort((a, b) => a.inputName.localeCompare(b.inputName));
    const total = rows.reduce((sum, item) => sum + Number(item.totalQuantityOpen), 0);

    const exportToExcel = () => {
        if (!rows.length) return;
        const data = rows.map((item) => ({ Produto: item.inputName, "Quantidade em Aberto": item.totalQuantityOpen }));
        data.push({ Produto: "Total", "Quantidade em Aberto": total });
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(data), "Insumos");
        XLSX.writeFile(workbook, "InsumosConsolidados.xlsx");
    };

    return (
        <Box>
            <Typography variant="h5" fontWeight="bold" color={colors.grey[400]}>
                Insumos Consolidados de todas as Aplicações em Aberto
            </Typography>
            {error ? <Typography color="error" sx={{ mt: 1 }}>{error}</Typography> :
                loading ? <CircularProgress size={24} sx={{ mt: 2 }} /> :
                !rows.length ? <Typography sx={{ mt: 1 }}>Nenhum insumo com saldo em aberto.</Typography> :
                <>
                    <Box mt={2} mb={1}>
                        <Button variant="contained" onClick={exportToExcel} size="small"
                            sx={{ minWidth: 40, borderRadius: "12px", padding: "8px", backgroundColor: "#28a745" }}>
                            <FontAwesomeIcon icon={faFileExcel} size="lg" />
                        </Button>
                    </Box>
                    <Box sx={{ width: "400px", marginTop: "30px" }}>
                        {rows.map((item, i) => (
                            <Box key={item.inputId} px="2px" sx={{ display: "flex", justifyContent: "space-between", backgroundColor: i % 2 === 0 ? colors.grey[900] : "transparent" }}>
                                <Typography variant="h5" color={colors.grey[300]}>{item.inputName}</Typography>
                                <Typography variant="h5" color={colors.grey[400]}>{formatNumber(item.totalQuantityOpen)}</Typography>
                            </Box>
                        ))}
                        <Divider sx={{ marginTop: "10px" }} />
                        <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                            <Typography variant="h5" color={colors.grey[300]}>Total</Typography>
                            <Typography variant="h5" color={colors.grey[400]}>{formatNumber(total)}</Typography>
                        </Box>
                    </Box>
                </>
            }
        </Box>
    );
};
export default OpenApsAllprodsPage;
