/**
 * @fileoverview Card dependency operations for the MCP Kanban server
 *
 * This module provides functions for managing relationships/dependencies between
 * cards in Planka for Gantt chart scheduling.
 * A dependency represents that `cardId` depends on `dependencyCardId` / `predecessorCardId` (i.e., predecessor must finish first).
 */

import { z } from "zod";
import { plankaRequest } from "../common/utils.js";
import { PlankaCardDependencySchema } from "../common/types.js";

// Schema definitions
export const CreateCardDependencySchema = z.object({
    cardId: z.string().describe("Successor card ID (the card that depends on predecessor)"),
    predecessorCardId: z.string().optional().describe("Predecessor card ID"),
    dependencyCardId: z.string().optional().describe("Predecessor card ID (dependencyCardId)"),
});

export const DeleteCardDependencySchema = z.object({
    cardId: z.string().describe("Successor card ID"),
    predecessorCardId: z.string().optional().describe("Predecessor card ID to disconnect"),
    dependencyCardId: z.string().optional().describe("Predecessor card ID to disconnect"),
});

export const GetCardDependenciesSchema = z.object({
    cardId: z.string().describe("Card ID"),
});

export type CreateCardDependencyOptions = z.infer<
    typeof CreateCardDependencySchema
>;
export type DeleteCardDependencyOptions = z.infer<
    typeof DeleteCardDependencySchema
>;

const CardDependencyResponseSchema = z.object({
    item: PlankaCardDependencySchema,
    included: z.record(z.any()).optional(),
});

/**
 * Creates a dependency link between two cards.
 *
 * Endpoint: POST /api/cards/:cardId/card-dependencies { dependencyCardId }
 *
 * @param {string} cardId - The ID of the successor card
 * @param {string} dependencyCardId - The ID of the predecessor / dependency card
 * @returns {Promise<object>} The created card dependency record
 */
export async function createCardDependency(cardId: string, dependencyCardId: string) {
    try {
        const response = await plankaRequest(
            `/api/cards/${cardId}/card-dependencies`,
            {
                method: "POST",
                body: { dependencyCardId },
            },
        );
        const parsedResponse = CardDependencyResponseSchema.parse(response);
        return parsedResponse.item;
    } catch (error) {
        throw new Error(
            `Failed to create card dependency: ${
                error instanceof Error ? error.message : String(error)
            }`,
        );
    }
}

/**
 * Deletes a dependency link between two cards.
 *
 * Endpoint: DELETE /api/cards/:cardId/card-dependencies/dependencyCardId::dependencyCardId
 *
 * @param {string} cardId - The ID of the successor card
 * @param {string} dependencyCardId - The ID of the predecessor card to disconnect
 * @returns {Promise<{success: boolean, item?: object}>} Success indicator
 */
export async function deleteCardDependency(cardId: string, dependencyCardId: string) {
    try {
        const response = await plankaRequest(
            `/api/cards/${cardId}/card-dependencies/dependencyCardId:${dependencyCardId}`,
            {
                method: "DELETE",
            },
        );
        return { success: true, item: (response as any)?.item };
    } catch (error) {
        throw new Error(
            `Failed to delete card dependency: ${
                error instanceof Error ? error.message : String(error)
            }`,
        );
    }
}

/**
 * Retrieves dependencies for a specific card (both predecessors and successors).
 *
 * Searches board dependencies and card dependencies.
 *
 * @param {string} cardId - The ID of the card
 * @returns {Promise<{predecessors: Array<object>, successors: Array<object>, all: Array<object>}>}
 */
export async function getCardDependencies(cardId: string) {
    try {
        // First get the card to know its boardId
        const cardResponse = await plankaRequest(`/api/cards/${cardId}`) as {
            item?: { boardId?: string };
            included?: { cardDependencies?: Array<any> };
        };

        let allDependencies: Array<any> = [];

        if (Array.isArray(cardResponse?.included?.cardDependencies)) {
            allDependencies = cardResponse.included!.cardDependencies!;
        } else if (cardResponse?.item?.boardId) {
            const boardResponse = await plankaRequest(`/api/boards/${cardResponse.item.boardId}`) as {
                included?: { cardDependencies?: Array<any> };
            };
            if (Array.isArray(boardResponse?.included?.cardDependencies)) {
                allDependencies = boardResponse.included!.cardDependencies!;
            }
        }

        const predecessors = allDependencies.filter(
            (d) => d.cardId === cardId
        );
        const successors = allDependencies.filter(
            (d) => (d.dependencyCardId === cardId || d.predecessorCardId === cardId)
        );

        return {
            predecessors,
            successors,
            all: allDependencies.filter(
                (d) => d.cardId === cardId || d.dependencyCardId === cardId || d.predecessorCardId === cardId
            ),
        };
    } catch (error) {
        return {
            predecessors: [],
            successors: [],
            all: [],
        };
    }
}
