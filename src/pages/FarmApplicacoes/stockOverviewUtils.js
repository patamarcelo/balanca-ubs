export function overviewParams({farmIds,warehouseIds,q,category,start,end,page=1}){
 const params=new URLSearchParams({page:String(page)});
 if(farmIds!==null)params.set("farm_ids",farmIds.join(","));
 if(warehouseIds!==null)params.set("warehouse_ids",warehouseIds.join(","));
 if(q?.trim())params.set("q",q.trim());
 if(category)params.set("category",category);
 if(start)params.set("start_date",start);
 if(end)params.set("end_date",end);
 return params.toString();
}
export const selectedOptions=(options,ids)=>ids===null?options:options.filter(o=>ids.includes(o.id));
