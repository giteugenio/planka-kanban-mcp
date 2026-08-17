import { z } from "zod";

// Planka schemas
export const PlankaUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string().nullable(),
  username: z.string(),
  avatarUrl: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string().nullable(),
});

export const PlankaProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  // Planka v2.1.1 dropped the flat `background` string field (projects now use
  // backgroundType/backgroundGradient/backgroundImageId, and `background` is
  // simply absent). Accept any shape / absence so get_projects decodes on v2.
  background: z.any().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string().nullable(),
}).passthrough();

export const PlankaBoardSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string(),
  position: z.number(),
  createdAt: z.string(),
  updatedAt: z.string().nullable(),
});

export const PlankaListSchema = z.object({
  id: z.string(),
  boardId: z.string(),
  name: z.string(),
  position: z.number(),
  createdAt: z.string(),
  updatedAt: z.string().nullable(),
});

export const PlankaLabelSchema = z.object({
  id: z.string(),
  boardId: z.string(),
  name: z.string(),
  color: z.string(),
  createdAt: z.string(),
  updatedAt: z.string().nullable(),
});

// Define the stopwatch schema
export const PlankaStopwatchSchema = z.object({
  startedAt: z.string().nullable(),
  total: z.number(),
});

export const PlankaCardSchema = z.object({
  id: z.string(),
  listId: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  position: z.number(),
  startDate: z.string().nullable().optional(),
  dueDate: z.string().nullable(),
  // Planka v2.1.1 field name; a plain `isCompleted` does not exist on cards.
  isDueCompleted: z.boolean().nullable().optional(),
  stopwatch: PlankaStopwatchSchema.nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string().nullable(),
});

export const PlankaCardDependencySchema = z.object({
  id: z.string(),
  cardId: z.string(),
  dependencyCardId: z.string().optional(),
  predecessorCardId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string().nullable().optional(),
}).passthrough();

export const PlankaCardTaskDependencySchema = PlankaCardDependencySchema;

export const PlankaTaskSchema = z.object({
  id: z.string(),
  // Planka v2.1.1: tasks belong to a task-list (taskListId), not directly to a
  // card. `cardId` is no longer present on the task item, so it is optional and
  // `taskListId` is the real parent reference.
  cardId: z.string().optional(),
  taskListId: z.string().optional(),
  name: z.string(),
  isCompleted: z.boolean(),
  position: z.number(),
  assigneeUserId: z.string().nullable().optional(),
  linkedCardId: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string().nullable(),
}).passthrough();

export const PlankaCommentSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  userId: z.string(),
  text: z.string(),
  createdAt: z.string(),
  updatedAt: z.string().nullable(),
});

export const PlankaAttachmentSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  userId: z.string(),
  name: z.string(),
  url: z.string(),
  createdAt: z.string(),
  updatedAt: z.string().nullable(),
});

export const PlankaCardMembershipSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  userId: z.string(),
  createdAt: z.string(),
  updatedAt: z.string().nullable(),
});

export const PlankaBoardMembershipSchema = z.object({
  id: z.string(),
  boardId: z.string(),
  userId: z.string(),
  role: z.enum(["editor", "admin"]),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const PlankaProjectMembershipSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  userId: z.string(),
  role: z.enum(["editor", "admin"]),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const PlankaCardLabelSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  labelId: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

// Type exports for Planka
export type PlankaUser = z.infer<typeof PlankaUserSchema>;
export type PlankaProject = z.infer<typeof PlankaProjectSchema>;
export type PlankaBoard = z.infer<typeof PlankaBoardSchema>;
export type PlankaList = z.infer<typeof PlankaListSchema>;
export type PlankaLabel = z.infer<typeof PlankaLabelSchema>;
export type PlankaCard = z.infer<typeof PlankaCardSchema>;
export type PlankaCardTaskDependency = z.infer<
  typeof PlankaCardTaskDependencySchema
>;
export type PlankaTask = z.infer<typeof PlankaTaskSchema>;
export type PlankaComment = z.infer<typeof PlankaCommentSchema>;
export type PlankaAttachment = z.infer<typeof PlankaAttachmentSchema>;
export type PlankaCardMembership = z.infer<typeof PlankaCardMembershipSchema>;
export type PlankaBoardMembership = z.infer<typeof PlankaBoardMembershipSchema>;
export type PlankaProjectMembership = z.infer<
  typeof PlankaProjectMembershipSchema
>;
export type PlankaCardLabel = z.infer<typeof PlankaCardLabelSchema>;
