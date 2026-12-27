import { formatAuthorName } from "./historyMetadata";

const dayFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit"
});
const timeFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
});

export function groupMovementTimeline(moves) {
  const ordered = moves.map((movement, index) => ({
    movement, index, time: movement.datetime ? Date.parse(movement.datetime) : NaN
  })).sort((a,b) => (Number.isFinite(b.time)?b.time:-Infinity) - (Number.isFinite(a.time)?a.time:-Infinity) || a.index-b.index);
  const days = new Map();
  for (const {movement, index, time} of ordered) {
    const valid = Number.isFinite(time);
    const day = valid ? dayFormat.format(time) : "";
    if (!days.has(day)) days.set(day, {day, events: new Map(), productCount: 0});
    const group = days.get(day);
    // A real operation ID groups products from one request. Legacy rows without
    // that identity remain independent, even if their timestamps coincide.
    const key = movement.farm_operation_id
      ? JSON.stringify([movement.farm_operation_id, movement.kind, movement.storage_id, movement.farm_uid])
      : "legacy:" + index;
    if (!group.events.has(key)) group.events.set(key, {
      key, time: valid ? timeFormat.format(time) : "Horário não informado",
      kind: movement.kind, storageId: movement.storage_id, author: "", items: []
    });
    const event = group.events.get(key);
    event.author ||= formatAuthorName(movement.created_by_name);
    event.items.push(movement);
    group.productCount++;
  }
  return [...days.values()].map(group => ({...group, events: [...group.events.values()]}));
}
