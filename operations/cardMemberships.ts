/**
 * @fileoverview Card membership (assignment) operations for the MCP Kanban server
 *
 * This module provides functions for assigning and unassigning users to/from
 * individual cards in Planka v2.1.1 via the card-memberships API. This is
 * distinct from board memberships (see boardMemberships.ts), which control
 * board-level access rather than per-card assignment.
 */

import { z } from "zod";
import { plankaRequest } from "../common/utils.js";

// Schema definitions
/**
 * Schema for assigning a user to a card
 * @property {string} cardId - The ID of the card to assign the user to
 * @property {string} userId - The ID of the user to assign
 */
export const CreateCardMembershipSchema = z.object({
    cardId: z.string().describe("Card ID"),
    userId: z.string().describe("User ID to assign to the card"),
});

/**
 * Schema for retrieving the memberships (assignees) of a card
 * @property {string} cardId - The ID of the card to get memberships for
 */
export const GetCardMembershipsSchema = z.object({
    cardId: z.string().describe("Card ID"),
});

/**
 * Schema for unassigning a user from a card
 * @property {string} cardId - The ID of the card to unassign the user from
 * @property {string} userId - The ID of the user to unassign
 */
export const DeleteCardMembershipSchema = z.object({
    cardId: z.string().describe("Card ID"),
    userId: z.string().describe("User ID to unassign from the card"),
});

// Type exports
export type CreateCardMembershipOptions = z.infer<
    typeof CreateCardMembershipSchema
>;
export type DeleteCardMembershipOptions = z.infer<
    typeof DeleteCardMembershipSchema
>;

// Card membership schema (Planka v2.1.1 shape)
const CardMembershipSchema = z.object({
    id: z.string(),
    cardId: z.string(),
    userId: z.string(),
    createdAt: z.string(),
    updatedAt: z.string().nullable(),
}).passthrough();

const CardMembershipResponseSchema = z.object({
    item: CardMembershipSchema,
    included: z.record(z.any()).optional(),
});

// Function implementations
/**
 * Assigns a user to a card (creates a card membership).
 *
 * Note: the user must already be a member of the board the card belongs to.
 * Endpoint: POST /api/cards/:cardId/card-memberships { userId }
 *
 * @param {string} cardId - The ID of the card to assign the user to
 * @param {string} userId - The ID of the user to assign
 * @returns {Promise<object>} The created card membership
 * @throws {Error} If the assignment fails
 */
export async function addCardMembership(cardId: string, userId: string) {
    try {
        const response = await plankaRequest(
            `/api/cards/${cardId}/card-memberships`,
            {
                method: "POST",
                body: { userId },
            },
        );
        const parsedResponse = CardMembershipResponseSchema.parse(response);
        return parsedResponse.item;
    } catch (error) {
        throw new Error(
            `Failed to assign user to card: ${
                error instanceof Error ? error.message : String(error)
            }`,
        );
    }
}

/**
 * Retrieves the memberships (assigned users) of a card.
 *
 * Reads the card's included.cardMemberships (GET /api/cards/:cardId).
 *
 * @param {string} cardId - The ID of the card to get memberships for
 * @returns {Promise<Array<object>>} Array of card memberships
 */
export async function getCardMemberships(cardId: string) {
    try {
        const response = await plankaRequest(`/api/cards/${cardId}`) as {
            included?: { cardMemberships?: unknown[] };
        };
        const memberships = response?.included?.cardMemberships;
        if (Array.isArray(memberships)) {
            return memberships;
        }
        return [];
    } catch (error) {
        return [];
    }
}

/**
 * Unassigns a user from a card (deletes a card membership).
 *
 * Endpoint: DELETE /api/cards/:cardId/card-memberships/userId::userId
 * (the URL segment is literally `userId:<userId>`).
 *
 * @param {string} cardId - The ID of the card to unassign the user from
 * @param {string} userId - The ID of the user to unassign
 * @returns {Promise<{success: boolean}>} Success indicator
 * @throws {Error} If the unassignment fails
 */
export async function removeCardMembership(cardId: string, userId: string) {
    try {
        await plankaRequest(
            `/api/cards/${cardId}/card-memberships/userId:${userId}`,
            {
                method: "DELETE",
            },
        );
        return { success: true };
    } catch (error) {
        throw new Error(
            `Failed to unassign user from card: ${
                error instanceof Error ? error.message : String(error)
            }`,
        );
    }
}
