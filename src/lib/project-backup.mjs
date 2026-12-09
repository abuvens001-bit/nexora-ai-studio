const MAX_BACKUP_CHARS = 10 * 1024 * 1024;
const MAX_PROJECTS = 100;
const ALLOWED_MODES = new Set(["script", "ideas", "research", "titles", "general", "video"]);

export function createProjectBackup(projects, exportedAt = new Date().toISOString()) {
  return {
    format: "nexora-ai-studio-projects",
    version: 1,
    exportedAt,
    projects: Array.isArray(projects) ? projects.slice(0, MAX_PROJECTS) : []
  };
}

export function mergeProjectBackup(raw, existing = []) {
  if (typeof raw !== "string" || raw.length > MAX_BACKUP_CHARS) {
    throw new Error("Файл резервной копии пустой или превышает 10 МБ.");
  }
  let parsed;
  try { parsed = JSON.parse(raw); }
  catch { throw new Error("Файл не является корректным JSON."); }
  const source = Array.isArray(parsed) ? parsed : parsed?.projects;
  if (!Array.isArray(source) || source.length > MAX_PROJECTS) {
    throw new Error("В резервной копии должен быть список не более чем из 100 проектов.");
  }
  const knownIds = new Set((Array.isArray(existing) ? existing : []).map(item => String(item.id)));
  const imported = [];
  for (const [index, item] of source.entries()) {
    if (!item || typeof item !== "object" || typeof item.text !== "string" || !item.text.trim()) continue;
    const id = item.id ?? Date.now() + index;
    if (knownIds.has(String(id))) continue;
    imported.push({
      id,
      title: typeof item.title === "string" ? item.title.slice(0, 100) : "Импортированный проект",
      prompt: typeof item.prompt === "string" ? item.prompt.slice(0, 8000) : "",
      text: item.text.slice(0, 250000),
      mode: ALLOWED_MODES.has(item.mode) ? item.mode : "general",
      date: typeof item.date === "string" ? item.date.slice(0, 80) : "Импортировано"
    });
    knownIds.add(String(id));
  }
  return {
    projects: [...(Array.isArray(existing) ? existing : []), ...imported].slice(-MAX_PROJECTS),
    importedCount: imported.length
  };
}
