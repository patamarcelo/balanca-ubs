import { groupMovementTimeline } from "./movementTimelineUtils";

test("groups real multi-product operations by Brasília day and sorts events newest first", () => {
  const first={id:1,datetime:"2026-12-27T01:30:00Z",farm_operation_id:"op1",kind:"removed",storage_id:9,farm_uid:"uid"};
  const second={...first,id:2,created_by_name:"JOÃO DA SILVA"};
  const newer={...first,id:3,datetime:"2026-12-27T12:00:00Z",farm_operation_id:"op2",kind:"returned"};
  const groups=groupMovementTimeline([first,newer,second]);
  expect(groups.map(g=>g.day)).toEqual(["2026-12-27","2026-12-26"]);
  expect(groups[0].events[0]).toMatchObject({time:"09:00:00",kind:"returned",items:[newer]});
  expect(groups[1].events).toHaveLength(1);
  expect(groups[1].events[0]).toMatchObject({time:"22:30:00",author:"João da Silva",items:[first,second]});
  expect(groups[1].productCount).toBe(2);
});
test("does not merge unrelated legacy rows or operations sharing a timestamp", () => {
  const common={datetime:"2026-12-27T12:00:00Z",kind:"removed",storage_id:9};
  const groups=groupMovementTimeline([{...common,id:1},{...common,id:2},{...common,id:3,farm_operation_id:"a"},{...common,id:4,farm_operation_id:"b"}, {id:5}]);
  expect(groups[0].events).toHaveLength(4);
  expect(groups[1]).toMatchObject({day:"",events:[{time:"Horário não informado",author:""}]});
});
