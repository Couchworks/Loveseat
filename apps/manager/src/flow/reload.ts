import { findWorkItem, type WorkItemWithProject } from '../workItems/store.ts'
import type { FlowContext } from './context.ts'

export const reload = (context: FlowContext, found: WorkItemWithProject) => findWorkItem(context.db, found.item.id)!
