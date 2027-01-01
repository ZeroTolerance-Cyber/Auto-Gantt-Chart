import type {GanttTask} from './types';

export interface CriticalEdge {
  fromTaskId: string;
  toTaskId: string;
}

export interface CriticalPathResult {
  criticalTaskIds: Set<string>;
  criticalEdges: CriticalEdge[];
  floatByTaskId: Record<string, number>;
  projectDurationDays: number;
}

/**
 * Deterministic Critical Path Method (CPM) forward/backward pass over the acyclic task network.
 * Operates on Mon–Fri working-day durations (0 for milestones, >= 1 for leaf tasks).
 * Expands summary-parent dependencies cleanly onto leaf tasks/milestones so both
 * flat and nested phase schedules yield an accurate continuous Critical Path.
 */
export function computeCriticalPath(allTasks: GanttTask[]): CriticalPathResult {
  const criticalTaskIds = new Set<string>();
  const criticalEdges: CriticalEdge[] = [];
  const floatByTaskId: Record<string, number> = {};

  if (allTasks.length === 0) {
    return {
      criticalTaskIds,
      criticalEdges,
      floatByTaskId,
      projectDurationDays: 0,
    };
  }

  const taskMap = new Map<string, GanttTask>();
  for (const task of allTasks) {
    taskMap.set(task.id, task);
  }

  // Executable nodes are non-parent leaf tasks and all zero-duration milestones.
  let execTasks = allTasks.filter((t) => !t.isParent || t.isMilestone);
  if (execTasks.length === 0) {
    execTasks = allTasks;
  }
  const execIds = new Set(execTasks.map((t) => t.id));

  // Helper: terminal executable descendants of a summary parent
  const getTerminalExecDescendants = (parentId: string): string[] => {
    const parent = taskMap.get(parentId);
    if (!parent) return [];
    const descExec = parent.descendantIds.filter((id) => execIds.has(id));
    if (descExec.length === 0) return [];
    let maxEnd = -Infinity;
    for (const id of descExec) {
      const t = taskMap.get(id)!;
      if (t.endDayIndex > maxEnd) maxEnd = t.endDayIndex;
    }
    return descExec.filter((id) => taskMap.get(id)!.endDayIndex === maxEnd);
  };

  // Build adjacency lists (preds and succs) strictly on executable nodes
  const preds = new Map<string, Set<string>>();
  const succs = new Map<string, Set<string>>();
  for (const t of execTasks) {
    preds.set(t.id, new Set());
    succs.set(t.id, new Set());
  }

  const addEdge = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    if (!execIds.has(fromId) || !execIds.has(toId)) return;
    preds.get(toId)!.add(fromId);
    succs.get(fromId)!.add(toId);
  };

  for (const task of execTasks) {
    // Direct dependencies declared on the task itself
    for (const depId of task.dependencies) {
      if (execIds.has(depId)) {
        addEdge(depId, task.id);
      } else if (taskMap.has(depId)) {
        for (const termId of getTerminalExecDescendants(depId)) {
          addEdge(termId, task.id);
        }
      }
    }
  }

  // Inherit summary-parent dependencies onto entry tasks of that parent (tasks with no internal predecessor)
  for (const task of execTasks) {
    let pId = task.parentId;
    while (pId) {
      const parent = taskMap.get(pId);
      if (!parent) break;
      if (parent.dependencies.length > 0) {
        const descSet = new Set(parent.descendantIds);
        const hasInternalPred = Array.from(preds.get(task.id)!).some((id) => descSet.has(id));
        if (!hasInternalPred) {
          for (const depId of parent.dependencies) {
            if (execIds.has(depId)) {
              addEdge(depId, task.id);
            } else if (taskMap.has(depId)) {
              for (const termId of getTerminalExecDescendants(depId)) {
                addEdge(termId, task.id);
              }
            }
          }
        }
      }
      pId = parent.parentId;
    }
  }

  // Kahn topological sort with cycle safety guard
  const inDegree = new Map<string, number>();
  for (const t of execTasks) {
    inDegree.set(t.id, preds.get(t.id)!.size);
  }

  const queue: string[] = [];
  for (const t of execTasks) {
    if ((inDegree.get(t.id) ?? 0) === 0) {
      queue.push(t.id);
    }
  }

  const topo: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    topo.push(id);
    for (const nextId of succs.get(id) ?? []) {
      const deg = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, deg);
      if (deg === 0) {
        queue.push(nextId);
      }
    }
  }

  // Append any remaining nodes safely (defensive guard if expanded edges introduced a loop)
  if (topo.length < execTasks.length) {
    const seen = new Set(topo);
    for (const t of execTasks) {
      if (!seen.has(t.id)) topo.push(t.id);
    }
  }

  const dur = (id: string): number => {
    const t = taskMap.get(id)!;
    return t.isMilestone ? 0 : Math.max(1, t.durationDays);
  };

  // Forward pass: Early Start (ES) and Early Finish (EF)
  const es = new Map<string, number>();
  const ef = new Map<string, number>();

  for (const id of topo) {
    let earlyStart = 0;
    for (const predId of preds.get(id) ?? []) {
      const predFinish = ef.get(predId) ?? 0;
      if (predFinish > earlyStart) earlyStart = predFinish;
    }
    es.set(id, earlyStart);
    ef.set(id, earlyStart + dur(id));
  }

  let projectFinish = 0;
  for (const val of ef.values()) {
    if (val > projectFinish) projectFinish = val;
  }

  // Backward pass: Late Finish (LF) and Late Start (LS)
  const ls = new Map<string, number>();
  const lf = new Map<string, number>();

  for (let i = topo.length - 1; i >= 0; i -= 1) {
    const id = topo[i];
    const nextList = Array.from(succs.get(id) ?? []);
    let lateFinish = projectFinish;
    if (nextList.length > 0) {
      lateFinish = Infinity;
      for (const succId of nextList) {
        const succLateStart = ls.get(succId) ?? projectFinish;
        if (succLateStart < lateFinish) lateFinish = succLateStart;
      }
      if (!Number.isFinite(lateFinish)) lateFinish = projectFinish;
    }
    lf.set(id, lateFinish);
    ls.set(id, lateFinish - dur(id));
  }

  // Identify zero-float critical nodes & tight critical edges
  for (const id of topo) {
    const totalFloat = Math.max(0, Math.round((ls.get(id) ?? 0) - (es.get(id) ?? 0)));
    floatByTaskId[id] = totalFloat;
    if (totalFloat === 0) {
      criticalTaskIds.add(id);
    }
  }

  for (const toId of topo) {
    if (!criticalTaskIds.has(toId)) continue;
    const targetEs = es.get(toId) ?? 0;
    for (const fromId of preds.get(toId) ?? []) {
      if (!criticalTaskIds.has(fromId)) continue;
      if (Math.round((ef.get(fromId) ?? 0) - targetEs) === 0) {
        criticalEdges.push({fromTaskId: fromId, toTaskId: toId});
      }
    }
  }

  // Roll up minimum float onto summary parent rows for Task Inspector clarity
  for (const task of allTasks) {
    if (task.isParent && !task.isMilestone) {
      const descFloats = task.descendantIds
        .map((id) => floatByTaskId[id])
        .filter((v): v is number => v !== undefined);
      if (descFloats.length > 0) {
        floatByTaskId[task.id] = Math.min(...descFloats);
      }
    }
  }

  return {
    criticalTaskIds,
    criticalEdges,
    floatByTaskId,
    projectDurationDays: projectFinish,
  };
}
