import { Alert, Box, Button, Typography, IconButton, useTheme, Divider, Paper, Fab } from '@mui/material'
import LoadingButton from '@mui/lab/LoadingButton';
import SelectInputs from './select-inputs';
import DateTimeSelector from './date-time-select';

import { tokens } from '../../../../theme';

import { useEffect, useState, useRef, useMemo } from 'react';
import { flushSync } from 'react-dom';
import { useSelector } from 'react-redux';
import { selectApp, selectProjectConfig } from '../../../../store/plantio/plantio.selector';
import { getPreStDestination, normalizeText } from './project-config';

import { generalDataArr, generalProjecs, generalTypesProds, generalProds, generalAppsGeneral, getInsumosList } from './helper';

import { applyComplementAreas, getComplementError, syncComplementObservation } from "./partial-area";

import ComplementAreasTable from "./complement-areas-table";
import ListProducts from './list-products';
import CancelPresentationIcon from '@mui/icons-material/CancelPresentation';

import toast from "react-hot-toast";
import { selectIsAdminUser } from '../../../../store/user/user.selector';

import djangoApi from '../../../../utils/axios/axios.utils';

import Swal from "sweetalert2";
import OpenApsAllprodsPage from './list-prods-open-apss-all';

import html2canvas from "html2canvas";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";


import { ref, uploadString, getDownloadURL } from "firebase/storage";
import { storage } from "../../../../utils/firebase/firebase";




const ProdutosConsolidados = () => {
    const theme = useTheme();
    const colors = tokens(theme.palette.mode);
    const isAdminUser = useSelector(selectIsAdminUser);

    const openApp = useSelector(selectApp);
    const projectConfig = useSelector(selectProjectConfig);


    const [onlyDates, setOnlyDates] = useState([]);
    const [onlyProjetos, setOnlyProjetos] = useState([]);
    const [onlyTypes, setOnlyTypes] = useState([]);
    const [onlyProdutcts, setOnlyProdutcts] = useState([]);
    const [onlyApps, setOnlyApps] = useState([]);
    const [showDateTime, setShowDateTime] = useState(null);

    const [selectedData, setSelectedData] = useState({});
    const [observations, setObservations] = useState("");
    const [complementAreas, setComplementAreas] = useState({});
    const selectedComplementAreas = useMemo(() => Object.fromEntries(
        (selectedData.Ap || []).filter((ap) => complementAreas[ap] !== undefined && complementAreas[ap] !== "")
            .map((ap) => [ap, complementAreas[ap]])
    ), [selectedData.Ap, complementAreas]);
    const hasComplement = Object.keys(selectedComplementAreas).length > 0;

    useEffect(() => {
        setObservations((current) => syncComplementObservation(current, hasComplement));
    }, [hasComplement]);


    const [productsArr, setProductsArr] = useState([]);
    const [prodcutsToProtheus, setprodcutsToProtheus] = useState([]);
    const complementError = getComplementError(selectedComplementAreas, productsArr);

    const complementProducts = useMemo(() => applyComplementAreas(productsArr, selectedComplementAreas),
        [productsArr, selectedComplementAreas]);

    const [stOpened, setStOpened] = useState(null);
    const [stId, setStId] = useState(null);
    const [isCapturing, setIsCapturing] = useState(false);
    const [requirements, setRequirements] = useState({ key: "", data: [], error: "", loading: false });
    const selectedProjectsKey = JSON.stringify(selectedData?.Projeto || []);
    const route = useMemo(() => getPreStDestination(projectConfig, JSON.parse(selectedProjectsKey)), [projectConfig, selectedProjectsKey]);
    const routeKey = route.error ? "" : JSON.stringify([selectedProjectsKey, Boolean(route.internal), route.filial, route.armazem]);
    const filteredData = requirements.key === routeKey ? requirements.data : [];
    const requirementsReady = Boolean(routeKey && requirements.key === routeKey && !requirements.loading && !requirements.error);

    useEffect(() => {
        if (!routeKey) return;
        let current = true;
        setRequirements({ key: routeKey, data: [], error: "", loading: true });
        const params = new URLSearchParams();
        JSON.parse(selectedProjectsKey).forEach((name) => params.append("projeto", name));
        djangoApi.get("opensts/open-requirements/", {
            params,
            headers: { Authorization: `Token ${process.env.REACT_APP_DJANGO_TOKEN}` },
        }).then((res) => {
            if (!Array.isArray(res.data)) throw new Error("Resposta inválida");
            if (current) setRequirements({ key: routeKey, data: res.data, error: "", loading: false });
        }).catch((err) => {
            if (current) setRequirements({ key: routeKey, data: [], loading: false, error: err?.response?.data?.msg || "Não foi possível consultar as aplicações em aberto." });
        });
        return () => { current = false; };
    }, [routeKey, selectedProjectsKey, openApp]);


    const [isLoadingBtn, setIsLoadingBtn] = useState(false);

    const captureRef = useRef(null);
    const lastAutoTipoApRef = useRef("");


    // useEffect(() => {
    //     console.log('selectedData', selectedData);
    // }, [selectedData]);


    const handleClear = () => {
        console.log('clear')
        setComplementAreas({})
        setSelectedData({})
        setStOpened(null)
        setStId(null)
        setObservations("")
        setRequirements({ key: "", data: [], error: "", loading: false })
    }

    const savePreStImageToFirebase = async ({ dataUrl, stNumber }) => {
        const safeStNumber = stNumber?.toString().trim();

        if (!safeStNumber) {
            throw new Error("Número da Pré ST não informado para salvar imagem.");
        }

        const fileName = `pre_st_${safeStNumber}.png`;
        const path = `pre_st/${safeStNumber}/${fileName}`;

        const storageRef = ref(storage, path);

        await uploadString(storageRef, dataUrl, "data_url", {
            contentType: "image/png",
            customMetadata: {
                stNumber: safeStNumber,
                createdFrom: "handlerStProtheus",
            },
        });

        const downloadUrl = await getDownloadURL(storageRef);

        return {
            stNumber: safeStNumber,
            fileName,
            path,
            downloadUrl,
        };
    };

    const handleCapture = async (stNumber = stOpened, integrationId = stId) => {
        setIsCapturing(true);
        let failureMessage = stNumber
            ? `Pré-ST ${stNumber} aberta, mas não foi possível gerar a imagem.`
            : "Não foi possível gerar a imagem.";

        try {
            const element = captureRef.current;
            if (!element) throw new Error("Área de captura indisponível.");

            const canvas = await html2canvas(element, {
                useCORS: true,
                scale: 2,
            });
            const dataUrl = canvas.toDataURL("image/png");

            const link = document.createElement("a");
            link.href = dataUrl;
            link.download = `pre_st_${stNumber?.toString().trim() || "gerada"}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            if (stNumber) {
                failureMessage = `Pré-ST ${stNumber} aberta, mas o registro no Django está indisponível para vincular a imagem.`;
                if (!integrationId) throw new Error("ID da integração indisponível.");

                failureMessage = `Pré-ST ${stNumber} aberta, mas a imagem não foi salva no Firebase.`;
                const { downloadUrl } = await savePreStImageToFirebase({ dataUrl, stNumber });

                failureMessage = `Pré-ST ${stNumber} aberta e imagem enviada, mas o vínculo no Django falhou.`;
                await djangoApi.patch(
                    `opensts/${integrationId}/pre-st-image/`,
                    { pre_st_image_url: downloadUrl },
                    {
                        headers: {
                            Authorization: `Token ${process.env.REACT_APP_DJANGO_TOKEN}`,
                        },
                    }
                );
            }

            toast.success("Captura de tela gerada", {
                position: "top-center",
                duration: 5000,
            });
            return null;
        } catch (err) {
            console.error("Erro ao processar a imagem da Pré-ST:", err);
            toast.error(failureMessage, { position: "top-center", duration: 8000 });
            return failureMessage;
        } finally {
            setIsCapturing(false);
        }
    };

    useEffect(() => {
        if (openApp.length > 0) {

            const getDates = generalDataArr(openApp)
            const getProjetos = generalProjecs(openApp)
            const getTypes = generalTypesProds(openApp)
            const getProds = generalProds(openApp)
            const getApps = generalAppsGeneral(openApp)
            const getProducts = getInsumosList(openApp)


            if (getDates.length > 0) {
                setOnlyDates(getDates);
                setOnlyProjetos(getProjetos);
                setOnlyTypes(getTypes)
                setOnlyProdutcts(getProds)
                setOnlyApps(getApps)
                setProductsArr([])
                setProductsArr(getProducts)
            }
        }
    }, [openApp]);

    useEffect(() => {
        const selectedAps = selectedData?.Ap || [];
        const apSignature = selectedAps.join("||");

        const tipoOperacao = onlyTypes.find((type) => {
            const normalized = String(type || "")
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLowerCase()
                .trim();

            return normalized === "operacao";
        });

        if (!tipoOperacao) return;

        // Se não tem AP selecionada, libera para aplicar novamente na próxima seleção
        if (selectedAps.length === 0) {
            lastAutoTipoApRef.current = "";
            return;
        }

        // Só aplica automaticamente quando a AP mudar
        if (lastAutoTipoApRef.current === apSignature) return;

        lastAutoTipoApRef.current = apSignature;

        setSelectedData((prev) => {
            const currentTipos = Array.isArray(prev?.Tipo) ? prev.Tipo : [];

            if (currentTipos.includes(tipoOperacao)) {
                return prev;
            }

            return {
                ...prev,
                Tipo: [tipoOperacao],
            };
        });
    }, [selectedData?.Ap, onlyTypes]);

    const handlerStProtheus = async () => {
        if (complementError) {
            toast.error(complementError);
            return;
        }
        if (route.error || !requirementsReady) {
            toast.error(route.error || requirements.error || "Aguarde a consulta dos insumos em aberto.");
            return;
        }
        const selectedProjects = selectedData?.Projeto || [];
        const dataSelecionada = selectedData?.Data?.[0];
        const apSelecionada = selectedData?.Ap?.[0];
        const tipoSelecionado = selectedData?.Tipo?.[0];
        const insumoSelecionado = selectedData?.Insumo?.[0];

        const openAppsFiltradas = (openApp || []).filter((app) => {
            // console.log('aaapppppsss here', app)
            const farmName = app?.plantations?.[0]?.plantation?.farm_name || "";
            const appDate = app?.date || "";
            const appCode = app?.code || "";

            const appLabel = `${farmName?.replace('Fazenda ', '')} - ${appCode} | ${appDate}`;

            const matchProjeto = !selectedProjects.length || selectedProjects.includes(farmName);
            const matchData = !dataSelecionada || appDate === dataSelecionada;
            const matchAp = !apSelecionada || appLabel === apSelecionada;

            const matchTipo =
                !tipoSelecionado ||
                (app?.inputs || []).some(
                    (input) => input?.input?.input_type_name === tipoSelecionado
                );

            const matchInsumo =
                !insumoSelecionado ||
                (app?.inputs || []).some(
                    (input) => input?.input?.name === insumoSelecionado
                );

            return matchProjeto && matchData && matchAp && matchTipo && matchInsumo;
        });

        const harvestIdsFiltradas = [
            ...new Set(
                openAppsFiltradas
                    .flatMap((app) => app?.plantations || [])
                    .map((item) => item?.plantation?.harvest?.id)
                    .filter(Boolean)
            )
        ];

        const culturasFiltradas = [
            ...new Set(
                openAppsFiltradas
                    .flatMap((app) => app?.plantations || [])
                    .flatMap((item) => [
                        item?.plantation?.culture_name,
                        item?.plantation?.planned_culture_name,
                    ])
                    .filter(Boolean)
            )
        ];

        const observacaoCulturas = culturasFiltradas.length
            ? `Culturas: ${culturasFiltradas.join(", ")}`
            : "";

        const observacaoFinal = [
            syncComplementObservation(observations || '', hasComplement).trim(),
            observacaoCulturas,
        ].filter(Boolean).join("\n");

        setObservations(observacaoFinal);

        const getCode = route.filial;
        const getArmazenCode = route.armazem;
        const dataToSend = {
            ...selectedData,
            produtos: prodcutsToProtheus?.filter((prod) => normalizeText(prod.inputType) !== "operacao"),
            fazendaDestino: getCode,
            armazemDestino: getArmazenCode,
            observacao: observacaoFinal,
            produtosGeral: filteredData,
            safrasId: harvestIdsFiltradas
        }
        // console.log('dados Selecionados: ', dataToSend,)
        const params = JSON.stringify(dataToSend)
        console.log('data to send protheus: ', params)
        try {
            setIsLoadingBtn(true);

            const res = await djangoApi.post(
                "opensts/open_st_by_protheus/",
                { dados_st: params, request_mode: route.internal ? "internal" : "protheus" },
                {
                    headers: {
                        Authorization: `Token ${process.env.REACT_APP_DJANGO_TOKEN}`,
                    },
                }
            );

            console.log("Resposta ao abrir ST:", res);

            if (res.status === 201) {
                const { st_number, st_id, sent_by_email, request_mode } = res.data;

                flushSync(() => {
                    setStOpened(st_number);
                    setStId(st_id);
                });

                const imageError = await handleCapture(st_number, st_id);
                const internal = request_mode === "internal";
                const emailMessage = [
                    internal ? "Registrada no histórico, sem envio ao Protheus." : "",
                    sent_by_email === "Não" ? "O e-mail não foi enviado." : `Enviada por e-mail: ${sent_by_email}`,
                ].filter(Boolean).join(" ");
                const hasWarning = Boolean(imageError || sent_by_email === "Não");

                Swal.fire({
                    title: internal ? `Solicitação ${st_number} registrada` : `Pré-ST ${st_number} aberta`,
                    text: [emailMessage, imageError].filter(Boolean).join(" "),
                    icon: hasWarning ? "warning" : "success",
                    showCloseButton: hasWarning,
                });

                return;
            }

            Swal.fire({
                title: "Resposta inesperada",
                text: `O servidor respondeu com o status ${res.status}.`,
                icon: "warning",
                showCloseButton: true,
            });
        } catch (err) {
            const status = err?.response?.status;
            const responseData = err?.response?.data;

            console.error("Erro completo ao abrir ST:", err);
            console.error("Resposta do servidor:", {
                status,
                data: responseData,
                headers: err?.response?.headers,
            });

            if (!err?.response) {
                console.error("Requisição sem resposta do servidor:", err?.request);
            }

            const errorTitle =
                responseData?.msg ||
                (status === 504
                    ? "Timeout ao abrir a ST"
                    : status === 502
                        ? "Erro de comunicação com o Protheus"
                        : "Erro ao abrir a ST");

            const errorMessage =
                responseData?.error ||
                responseData?.detail ||
                (status
                    ? `O servidor respondeu com o status ${status}.`
                    : "O servidor não respondeu. Verifique a conexão ou os logs do Railway.");

            await Swal.fire({
                title: errorTitle,
                text: errorMessage,
                icon: "error",
                showCloseButton: true,
            });

            toast.error(errorMessage, {
                position: "top-center",
                duration: 8000,
            });
        } finally {
            console.log("Finalizando abertura da ST");
            setIsLoadingBtn(false);
        }
    }

    useEffect(() => {
        const getCurrentDateTime = () => {
            const now = new Date();
            const pad = (num) => num.toString().padStart(2, '0');
            const day = pad(now.getDate());
            const month = pad(now.getMonth() + 1); // Months are zero-based
            // const year = now.getFullYear().toString().slice(-2); // Get last 2 digits of year
            const year = now.getFullYear().toString(); // Get last 2 digits of year
            const hours = pad(now.getHours());
            const minutes = pad(now.getMinutes());

            return `${day}/${month}/${year} - ${hours}:${minutes}`;
        };
        if (selectedData) {
            setShowDateTime(getCurrentDateTime());
        }
    }, [selectedData]);

    return (
        <Box
            width={"100%"}
        >
            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(6, 200px) minmax(100px, 170px) 20px',
                    columnGap: '20px',
                    alignItems: 'center',
                }}
            >
                <SelectInputs label="Projeto" inputsArr={onlyProjetos} setSelectedData={setSelectedData} selectedData={selectedData} />
                <SelectInputs label="Data" inputsArr={onlyDates} setSelectedData={setSelectedData} selectedData={selectedData} />
                <SelectInputs label="Ap" inputsArr={onlyApps} setSelectedData={setSelectedData} selectedData={selectedData} />
                <SelectInputs label="Tipo" inputsArr={onlyTypes} setSelectedData={setSelectedData} selectedData={selectedData} />
                <SelectInputs label="Insumo" inputsArr={onlyProdutcts} setSelectedData={setSelectedData} selectedData={selectedData} />
                <DateTimeSelector label="DateTime" setSelectedData={setSelectedData} selectedData={selectedData} />
                {
                    Object.keys(selectedData).length > 0 && isAdminUser &&
                    <>

                        <Box
                            sx={{
                                justifySelf: 'center',
                            }}
                        >
                            <LoadingButton
                                variant="contained"
                                color={route.internal ? "primary" : "success"}
                                sx={{whiteSpace:"nowrap", fontSize:12}}
                                onClick={handlerStProtheus}
                                disabled={Boolean(stOpened || complementError || isCapturing || !requirementsReady || !selectedData?.Ap?.length || !prodcutsToProtheus?.some((prod) => normalizeText(prod.inputType) !== 'operacao'))}
                                loading={isLoadingBtn}
                            >{route.internal ? "Registrar solicitação" : "Gerar St"}</LoadingButton>
                        </Box>
                        <Fab
                            color="success"
                            onClick={() => handleCapture()}
                            disabled={isLoadingBtn || isCapturing}
                            aria-label="Capturar imagem"
                            sx={{
                                position: "fixed",
                                bottom: 24,
                                right: 28,
                                boxShadow: 4,
                            }}
                        >
                            <PhotoCameraIcon />
                        </Fab>
                        <Box
                            sx={{
                                justifySelf: 'center',
                            }}
                        >
                            <IconButton aria-label="delete" onClick={handleClear} disabled={isLoadingBtn || isCapturing} color="error">
                                <CancelPresentationIcon />
                            </IconButton>
                        </Box>
                    </>
                }
            </Box>
            {route.warning && <Alert severity="warning" sx={{ mt: 1, mb: 1 }}>
                {route.warning}
            </Alert>}
            {
                Object.keys(selectedData).length > 0 &&
                <Box>
                    <Box
                        ref={captureRef}
                        sx={{
                            display: 'inline-block',
                            paddingRight: '20px'
                        }}
                    >
                        <Box
                            component={stOpened && Paper}
                            elevation={stOpened && 8}
                            sx={{
                                paddingLeft: '20px',
                                marginTop: '5px',
                                marginRight: '-10px',
                                paddingTop: 1
                            }}
                        >
                            <Typography sx={{ fontSize: '12px' }} color={colors.textColor[100]}>{showDateTime}</Typography>
                            {
                                stOpened && stOpened !== 0 &&
                                <Typography sx={{ marginLeft: '-20px', fontWeight: '600', fontSize: '16px', marginTop: '0px', backgroundColor: 'blue', padding: '0px 40px 0px 20px', }} color={colors.textColor[200]}>Pré ST:
                                    <span style={{ fontSize: '16px', fontWeight: 'bold', marginTop: '10px', marginLeft: '10px', }} color={colors.textColor[100]}>{stOpened}</span>
                                </Typography>
                            }
                            {stOpened && stOpened === 0 &&
                                <Typography sx={{ marginLeft: '-30px', fontWeight: '600', fontSize: '16px', marginTop: '0px', backgroundColor: 'red', padding: '0px 40px 0px 30px', }} color={colors.textColor[200]}>Erro ao abrir Pré ST
                                </Typography>

                            }
                        </Box>
                        <ListProducts selectedData={selectedData} productsArr={complementProducts} setprodcutsToProtheus={setprodcutsToProtheus} setObservations={setObservations} observations={observations} hasComplement={hasComplement} />
                    </Box>
                    <ComplementAreasTable
                        aps={selectedData.Ap || []}
                        areas={complementAreas}
                        setAreas={setComplementAreas}
                        error={complementError}
                    />
                    {
                        selectedData &&
                        <>
                            <Divider />
                            <Box
                                sx={{
                                    paddingLeft: '20px',
                                    marginTop: '5px',
                                    marginRight: '-10px',
                                    marginBottom: '40px'
                                }}
                            >
                                <OpenApsAllprodsPage filteredData={filteredData} loading={Boolean(routeKey && !requirementsReady && !requirements.error)} error={route.error || requirements.error} />
                            </Box>
                        </>
                    }
                </Box>
            }

        </Box>
    );
}

export default ProdutosConsolidados;