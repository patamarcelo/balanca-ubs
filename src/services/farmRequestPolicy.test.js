import { authenticatedFarmRequest, farmErrorMessage } from "./farmRequestPolicy";

const auth = () => ({currentUser:{uid:"one",getIdToken:jest.fn(async force => force?"fresh":"old")}});
const http = (status, detail) => ({response:{status,data:{detail}}});

test("refreshes an invalid Firebase session once, preserving the request", async () => {
 const a=auth(),send=jest.fn().mockRejectedValueOnce(http(403,"Sessão inválida.")).mockResolvedValueOnce("ok");
 await expect(authenticatedFarmRequest(a,send)).resolves.toBe("ok");
 expect(send.mock.calls).toEqual([["old"],["fresh"]]);
});
test.each([http(403,"Permissão administrativa necessária."),http(400,"Área inválida.")])("does not retry validation or permission errors",async error=>{
 const a=auth(), send=jest.fn().mockRejectedValue(error);
 await expect(authenticatedFarmRequest(a,send)).rejects.toBe(error);
 expect(send).toHaveBeenCalledTimes(1);
});
test("expired refresh returns a visible session error, not a third request",async()=>{
 const a=auth(),send=jest.fn().mockRejectedValue(http(401,"Sessão inválida."));
 await expect(authenticatedFarmRequest(a,send)).rejects.toMatchObject({farmSession:true});
 expect(send).toHaveBeenCalledTimes(2);
});
test("does not return an old session response after changing user",async()=>{
 const a=auth();
 await expect(authenticatedFarmRequest(a,async()=>{a.currentUser={uid:"other"};return "old data"})).rejects.toMatchObject({farmSession:true});
});
test("never renders an object as an alert",()=>{
 expect(farmErrorMessage(http(400,{field:"invalid"}),"fallback")).toBe("fallback");
 expect(farmErrorMessage(http(400,["Inválido.","Revise."]))).toBe("Inválido. Revise.");
});
