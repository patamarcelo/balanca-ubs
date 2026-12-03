import { useLayoutEffect, useRef, useState } from "react";
import { Box, CircularProgress, Paper, Skeleton, Stack, Typography } from "@mui/material";

// Measure the actual position, not a hardcoded header height. Keep a usable
// minimum on small screens and allow the page to scroll when necessary.
export function WorkspaceLayout({ children }) {
  const ref = useRef(null);
  const [height, setHeight] = useState(520);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame;
    const measure = () => {
      const viewportHeight = window.visualViewport?.height || window.innerHeight;
      const top = Math.max(0, el.getBoundingClientRect().top);
      const minHeight = window.innerWidth < 1200 ? 360 : 480;
      const next = Math.max(minHeight, Math.floor(viewportHeight - top - 28));
      setHeight(old => old === next ? old : next);
    };
    const schedule = () => { window.cancelAnimationFrame(frame); frame = window.requestAnimationFrame(measure); };
    measure();
    window.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("resize", schedule);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    if (el.parentElement) observer?.observe(el.parentElement);
    observer?.observe(document.documentElement);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      observer?.disconnect();
    };
  }, []);
  return <Box ref={ref} sx={{"--planner-map-height": height + "px", display:"grid",
    gridTemplateColumns:{xs:"minmax(0,1fr)",lg:"clamp(340px,27vw,460px) minmax(0,1fr)"},
    gridTemplateAreas:{xs:'"controls" "map" "list"',lg:'"controls map" "list map"'},
    gridTemplateRows:{xs:"auto auto auto",lg:"auto minmax(0,1fr)"},height:{lg:"var(--planner-map-height)"},gap:1,alignItems:"stretch"}}>
    {children}
  </Box>;
}

export function MapLoading({ label, overlay = false }) {
  return <Box role="status" aria-live="polite" sx={{
    position: overlay ? "absolute" : "relative", inset: overlay ? 0 : undefined,
    height:"100%", display:"grid", placeItems:"center",
    bgcolor: overlay ? (theme => theme.palette.mode === "dark" ? "rgba(19,43,61,.68)" : "rgba(241,246,248,.78)") : "background.paper",
    zIndex: overlay ? 3 : undefined, pointerEvents: overlay ? "none" : undefined,
  }}>
    <Paper variant="outlined" sx={{p:2.5, borderRadius:2, mx:2, maxWidth:340}}>
      <Stack spacing={1.5} alignItems="center">
        <CircularProgress color="primary" size={34} thickness={4} />
        <Typography color="text.primary" fontWeight={600} textAlign="center">{label}</Typography>
      </Stack>
    </Paper>
  </Box>;
}

export function CatalogSkeleton() {
  return <Box role="status" aria-live="polite" aria-busy="true" sx={{mb:2}}>
    <Box sx={{display:"grid",gridTemplateColumns:{xs:"1fr",md:"2fr 1fr 1fr"},gap:1}}>
      {[0,1,2].map(i => <Skeleton key={i} variant="rounded" animation="wave" height={40} sx={{bgcolor:"action.disabledBackground"}} />)}
    </Box>
    <Stack direction="row" alignItems="center" spacing={1} mt={1.5}>
      <CircularProgress size={18} />
      <Typography color="text.secondary">Carregando projetos, safras e ciclos...</Typography>
    </Stack>
  </Box>;
}

export function WorkspaceSkeleton() {
  return <Box aria-busy="true">
    <Stack direction="row" spacing={1} mb={1} flexWrap="wrap">
      <Skeleton variant="rounded" animation="wave" width={240} height={36} />
      {[0,1,2].map(i => <Skeleton key={i} variant="rounded" animation="wave" width={120} height={32} />)}
    </Stack>
    <WorkspaceLayout>
      <Paper variant="outlined" sx={{gridArea:"controls",p:1.25}}><CatalogSkeleton /></Paper>
      <Paper variant="outlined" sx={{gridArea:"map",overflow:"hidden",height:{xs:"var(--planner-map-height)",lg:"100%"}}}>
        <MapLoading label="Carregando talhões e plantios do projeto..." />
      </Paper>
      <Paper variant="outlined" sx={{gridArea:"list",p:2,minHeight:0,height:{lg:"100%"},boxSizing:"border-box",overflow:"hidden"}}>
        <Stack spacing={1.5}>
          <Skeleton animation="wave" width="75%" height={26} />
          <Skeleton animation="wave" width="60%" />
          <Skeleton variant="rounded" animation="wave" height={36} />
          <Skeleton variant="rounded" animation="wave" height={36} />
          {Array.from({length:6},(_,i) => <Stack key={i} direction="row" spacing={1.5} alignItems="center">
            <Skeleton variant="rounded" animation="wave" width={22} height={22} />
            <Box sx={{flex:1}}><Skeleton width="35%" /><Skeleton width="70%" /></Box>
          </Stack>)}
        </Stack>
      </Paper>
    </WorkspaceLayout>
  </Box>;
}
