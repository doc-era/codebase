import { Injectable } from '@nestjs/common';
import { LexoRank } from 'lexorank';

@Injectable()
export class LexorankService {
  /**
   * Generate initial rank for the first item
   */
  generateInitialRank(): string {
    return LexoRank.middle().toString();
  }

  /**
   * Generate rank between two ranks
   * @param rank1 - Lower rank (or null for beginning)
   * @param rank2 - Higher rank (or null for end)
   */
  generateRankBetween(rank1: string | null, rank2: string | null): string {
    if (rank1 === null && rank2 === null) {
      return this.generateInitialRank();
    }

    if (rank1 === null) {
      // Insert at the beginning
      const rank2Obj = LexoRank.parse(rank2);
      return rank2Obj.genPrev().toString();
    }

    if (rank2 === null) {
      // Insert at the end
      const rank1Obj = LexoRank.parse(rank1);
      return rank1Obj.genNext().toString();
    }

    // Insert between two ranks
    const rank1Obj = LexoRank.parse(rank1);
    const rank2Obj = LexoRank.parse(rank2);
    return rank1Obj.between(rank2Obj).toString();
  }

  /**
   * Reorder items by generating new ranks based on new order
   * @param items - Array of items with id and current rank
   * @param newOrder - Array of item IDs in the desired order
   */
  reorderItems<T extends { id: string; lexorank: string }>(
    items: T[],
    newOrder: string[],
  ): Array<{ id: string; newRank: string }> {
    if (newOrder.length === 0) {
      return [];
    }

    // Create a map of current ranks by ID
    const rankMap = new Map<string, string>();
    items.forEach((item) => {
      rankMap.set(item.id, item.lexorank);
    });

    // Generate new ranks for the new order
    const result: Array<{ id: string; newRank: string }> = [];
    let prevRank: string | null = null;

    for (let i = 0; i < newOrder.length; i++) {
      const itemId = newOrder[i];
      const currentRank = rankMap.get(itemId);

      if (!currentRank) {
        // Item not found, skip
        continue;
      }

      // Calculate new rank
      let newRank: string;

      if (i === 0) {
        // First item - check if we need to move it
        if (newOrder.length === 1) {
          // Only one item, keep current rank or generate initial
          newRank = currentRank || this.generateInitialRank();
        } else {
          // Get the rank of the next item
          const nextItemId = newOrder[i + 1];
          const nextRank = rankMap.get(nextItemId);
          newRank = this.generateRankBetween(null, nextRank || null);
        }
      } else if (i === newOrder.length - 1) {
        // Last item
        newRank = this.generateRankBetween(prevRank, null);
      } else {
        // Middle item - get next rank
        const nextItemId = newOrder[i + 1];
        const nextRank = rankMap.get(nextItemId);
        newRank = this.generateRankBetween(prevRank, nextRank || null);
      }

      result.push({ id: itemId, newRank });
      prevRank = newRank;
    }

    return result;
  }

  /**
   * Generate rank for inserting at a specific position
   * @param items - Array of items with lexorank, ordered by lexorank
   * @param position - Position to insert (0-based)
   */
  generateRankForPosition<T extends { lexorank: string }>(
    items: T[],
    position: number,
  ): string {
    if (items.length === 0) {
      return this.generateInitialRank();
    }

    if (position <= 0) {
      // Insert at the beginning
      const firstRank = items[0].lexorank;
      return this.generateRankBetween(null, firstRank);
    }

    if (position >= items.length) {
      // Insert at the end
      const lastRank = items[items.length - 1].lexorank;
      return this.generateRankBetween(lastRank, null);
    }

    // Insert between two items
    const prevRank = items[position - 1].lexorank;
    const nextRank = items[position].lexorank;
    return this.generateRankBetween(prevRank, nextRank);
  }
}
