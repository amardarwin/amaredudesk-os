import { UsageType } from '../types';

// Offline-first smart parser for teacher practical notes (zero API key required)
const processNote = async (note: string, availableApparatusNames: string[]): Promise<any> => {
  const lower = (note || '').toLowerCase();

  // Detect Class (6-10)
  const clsMatch = lower.match(/\b(6|7|8|9|10)(?:th)?\b/);
  const className = clsMatch ? clsMatch[1] : '10';

  // Detect consumable vs reusable
  const consumableHints = ['acid', 'hcl', 'naoh', 'litmus', 'indicator', 'phenolphthalein', 'chemical', 'solution', 'salt', 'powder', 'paper'];
  const usageType = consumableHints.some((k) => lower.includes(k))
    ? UsageType.CONSUMABLE
    : UsageType.REUSABLE;

  // Match apparatus names from inventory
  const apparatusUsed: { name: string; quantity: number }[] = [];
  for (const name of availableApparatusNames) {
    const tokens = name.toLowerCase().split(/[\s(),/-]+/).filter((t) => t.length >= 3);
    if (tokens.some((tok) => lower.includes(tok))) {
      const qtyMatch = lower.match(new RegExp(`(\\d+)\\s*(?:pcs|nos|bottles|boxes|strips)?\\s*${tokens[0]}`));
      apparatusUsed.push({ name, quantity: qtyMatch ? parseInt(qtyMatch[1], 10) : 1 });
    }
  }

  return {
    className,
    chapter: 'Practical Activity',
    activity: note.trim() || 'Laboratory Practical Session',
    apparatusUsed,
    usageType,
  };
};

export const GeminiService = {
  processNote,
};
