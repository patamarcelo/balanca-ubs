import { newProjectGroups, buildGrantTasks, applyGrantTasks } from "./creationOptions";

const preview={
  farms:{f:{name:"Fazenda A"},g:{name:"Fazenda B"}},
  projects:{a:{name:"Projeto A",farm_key:"f",id:null},b:{name:"Projeto B",farm_key:"f",id:3},
    c:{name:"Projeto C",farm_key:"g",id:null},d:{name:"Projeto D",farm_key:"f",id:null}},
};

test("only newly created projects are added and users across farms are deduplicated",()=>{
  const groups=newProjectGroups(preview);
  expect(groups[0].projects.map(p=>p.key)).toEqual(["a","d"]);
  const tasks=buildGrantTasks(groups,{f:["u1","u2"],g:["u1"]},{a:{id:10},c:{id:11},d:{id:12}});
  expect(tasks).toEqual([{uid:"u1",projectIds:[10,12,11]},{uid:"u2",projectIds:[10,12]}]);
});

test("missing confirmed IDs do not grant access to another project",()=>{
  expect(()=>buildGrantTasks(newProjectGroups(preview),{f:["u1"]},{a:{id:10}})).toThrow();
});

test("failed grants can be retried without redoing the successful ones",async()=>{
  const tasks=[{uid:"u1",projectIds:[10]},{uid:"u2",projectIds:[10]}];
  const grant=jest.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("failed"));
  expect(await applyGrantTasks(tasks,grant)).toEqual([tasks[1]]);
  expect(grant).toHaveBeenCalledTimes(2);
});
