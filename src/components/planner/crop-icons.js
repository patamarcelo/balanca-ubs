import beans from "../../utils/assets/icons/beans2.png";
import soy from "../../utils/assets/icons/soy.png";
import rice from "../../utils/assets/icons/rice.png";
import corn from "../../utils/assets/icons/corn.png";
import { hasCulture } from "./progress";

const icons = {feijao:beans,soja:soy,arroz:rice,milho:corn};
const cropKey = value => String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
export const getCropIcon = row => hasCulture(row) ? icons[cropKey(row.cultura)] || null : null;
