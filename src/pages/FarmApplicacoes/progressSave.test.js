import { saveProgress } from "./progressSave";

const payload = {action:"progress",operation_id:"unique",version:"old",plantations:[{id:1,applied_area:220}]};
const app = {id:-1,plantations:[],progresses:[],inputs:[],farm_execution_audit:[{action:"progress",operation_id:"unique"}]};
test("uses a complete successful response",async()=>{
 const request=jest.fn().mockResolvedValue({ok:true,application:app});
 await expect(saveProgress(request,2,-1,payload)).resolves.toBe(app);
 expect(request).toHaveBeenCalledTimes(1);
});
test.each([new Error("Network error"),{response:{status:400,data:{detail:"Erro"}}},{response:{status:500}}])("reconciles an already committed operation without repeating the POST",async error=>{
 const request=jest.fn().mockRejectedValueOnce(error).mockResolvedValueOnce({applications:[app]});
 await expect(saveProgress(request,2,-1,payload)).resolves.toBe(app);
 expect(request.mock.calls).toEqual([["projects/2/applications/-1/actions/","POST",payload],["projects/2/applications/"]]);
});
test("reconciles incomplete success response",async()=>{
 const request=jest.fn().mockResolvedValueOnce({ok:true}).mockResolvedValueOnce({applications:[app]});
 await expect(saveProgress(request,2,-1,payload)).resolves.toBe(app);
});
test("does not match another user's operation or infer from area totals",async()=>{
 const request=jest.fn().mockRejectedValueOnce(new Error("Network")).mockResolvedValueOnce({applications:[{...app,farm_execution_audit:[{action:"progress",operation_id:"different"}]}]});
 await expect(saveProgress(request,2,-1,payload)).rejects.toMatchObject({uncertain:true});
 expect(request).toHaveBeenCalledTimes(2);
});
test("returns validation errors as plain strings if not committed",async()=>{
 const request=jest.fn().mockRejectedValueOnce({response:{status:400,data:{detail:["Área inválida."]}}}).mockResolvedValueOnce({applications:[]});
 await expect(saveProgress(request,2,-1,payload)).rejects.toMatchObject({uncertain:false,message:"Área inválida."});
});
test("does not query another session after a session failure",async()=>{
 const request=jest.fn().mockRejectedValue({farmSession:true,response:{status:401,data:{detail:"Sessão expirada."}}});
 await expect(saveProgress(request,2,-1,payload)).rejects.toMatchObject({uncertain:true});
 expect(request).toHaveBeenCalledTimes(1);
});
