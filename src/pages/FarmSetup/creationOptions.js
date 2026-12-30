// Only projects confirmed as newly created are eligible for this operation.
export function newProjectGroups(preview) {
  return Object.entries(preview?.farms || {}).map(([key, farm]) => ({
    key, name: farm.name,
    projects: Object.entries(preview?.projects || {})
      .filter(([, project]) => project.farm_key === key && !project.id)
      .map(([key, project]) => ({key, name: project.name})),
  })).filter(farm => farm.projects.length);
}

export function buildGrantTasks(groups, farmUsers, createdProjects) {
  const tasks = new Map();
  for (const farm of groups) {
    const users = farmUsers[farm.key] || [];
    if (!users.length) continue;
    const ids = farm.projects.map(({key}) => createdProjects?.[key]?.id);
    if (ids.some(id => !Number.isInteger(id) || id <= 0)) {
      throw new Error("O servidor não confirmou os IDs dos projetos novos. Verifique os acessos na tela de usuários.");
    }
    for (const uid of users) {
      if (!tasks.has(uid)) tasks.set(uid, new Set());
      ids.forEach(id => tasks.get(uid).add(id));
    }
  }
  return Array.from(tasks, ([uid, ids]) => ({uid, projectIds: [...ids]}));
}

export async function applyGrantTasks(tasks, grant) {
  const failed = [];
  // Limit parallel requests to avoid overwhelming Firebase and Django.
  for (let i = 0; i < tasks.length; i += 4) {
    const batch = tasks.slice(i, i + 4);
    const results = await Promise.allSettled(batch.map(async task => grant(task.uid, task.projectIds)));
    results.forEach((result, index) => {
      if (result.status === "rejected") failed.push(batch[index]);
    });
  }
  return failed;
}
