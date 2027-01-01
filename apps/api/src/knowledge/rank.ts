import type { GoogleGenAI } from '@google/genai';

export type KnowledgeChunkInput = Record<string, unknown>;

interface IncomingKnowledgeChunk {
  id: string;
  docId: string;
  docTitle: string;
  scope: 'global' | 'repository';
  workspaceId?: string;
  workspaceName?: string;
  heading?: string;
  text: string;
}

interface RankedKnowledgeResult {
  docId: string;
  docTitle: string;
  scope: 'global' | 'repository';
  workspaceId?: string;
  workspaceName?: string;
  chunkId: string;
  excerpt: string;
  fullText: string;
  score: number;
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const ai = a[i] ?? 0;
    const bi = b[i] ?? 0;
    dot += ai * bi;
    normA += ai * ai;
    normB += bi * bi;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

function computeLexicalScore(queryText: string, chunk: IncomingKnowledgeChunk): number {
  const tokens = queryText
    .toLowerCase()
    .replace(/[^a-z0-9_\-\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  if (tokens.length === 0) return 0;

  const hayText = (chunk.text || '').toLowerCase();
  const hayTitle = `${chunk.docTitle || ''} ${chunk.heading || ''}`.toLowerCase();

  let hits = 0;
  for (const tok of tokens) {
    if (hayTitle.includes(tok)) hits += 1.6;
    if (hayText.includes(tok)) hits += 1.0;
  }

  const normalized = Math.min(1, hits / Math.max(2, tokens.length * 1.4));
  // Boost repository-scoped context slightly on equal matches
  const scopeBonus = chunk.scope === 'repository' ? 0.05 : 0;
  return Math.min(1, normalized + scopeBonus);
}

export async function rankKnowledgeChunks(
  ai: GoogleGenAI | null,
  queryText: string,
  rawChunks: KnowledgeChunkInput[],
  topK = 5
): Promise<{ results: RankedKnowledgeResult[]; usedEmbeddings: boolean }> {
  const validChunks: IncomingKnowledgeChunk[] = (Array.isArray(rawChunks) ? rawChunks : [])
    .filter((c) => c && typeof c.text === 'string' && c.text.trim().length > 0)
    .slice(0, 80)
    .map((c, idx) => ({
      id: String(c.id || `chk_${idx}`),
      docId: String(c.docId || 'unknown_doc'),
      docTitle: String(c.docTitle || 'Untitled Document'),
      scope: c.scope === 'repository' ? 'repository' : 'global',
      workspaceId: c.workspaceId ? String(c.workspaceId) : undefined,
      workspaceName: c.workspaceName ? String(c.workspaceName) : undefined,
      heading: c.heading ? String(c.heading) : undefined,
      text: String(c.text).slice(0, 1500)
    }));

  if (validChunks.length === 0) {
    return { results: [], usedEmbeddings: false };
  }

  const lexScored = validChunks.map((chunk) => ({
    chunk,
    lexScore: computeLexicalScore(queryText, chunk)
  }));
  lexScored.sort((a, b) => b.lexScore - a.lexScore);

  const candidates = lexScored.slice(0, 16);
  let usedEmbeddings = false;
  const semanticMap = new Map<string, number>();

  if (ai && candidates.length > 0 && queryText.trim().length > 0) {
    try {
      const contents = [
        queryText.slice(0, 1200),
        ...candidates.map((c) => `${c.chunk.docTitle}\n${c.chunk.text}`.slice(0, 1200))
      ];
      const embRes = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents
      });
      const vectors: number[][] = Array.isArray(embRes?.embeddings)
        ? embRes.embeddings.map((e) => (Array.isArray(e?.values) ? e.values : []))
        : [];

      const queryVec = vectors[0];
      if (vectors.length === contents.length && queryVec && queryVec.length > 0) {
        usedEmbeddings = true;
        candidates.forEach((c, i) => {
          const sim = Math.max(0, cosineSimilarity(queryVec, vectors[i + 1] || []));
          semanticMap.set(c.chunk.id, sim);
        });
      }
    } catch (embErr) {
      console.warn('Embedding fallback to lexical ranking:', embErr);
    }
  }

  const blended: RankedKnowledgeResult[] = candidates.map(({ chunk, lexScore }) => {
    const semScore = semanticMap.get(chunk.id) ?? 0;
    const finalScore = usedEmbeddings
      ? Math.round((semScore * 0.72 + lexScore * 0.28) * 100) / 100
      : Math.round(lexScore * 100) / 100;

    return {
      docId: chunk.docId,
      docTitle: chunk.docTitle,
      scope: chunk.scope,
      ...(chunk.workspaceId ? { workspaceId: chunk.workspaceId } : {}),
      ...(chunk.workspaceName ? { workspaceName: chunk.workspaceName } : {}),
      chunkId: chunk.id,
      excerpt: chunk.text.replace(/\s+/g, ' ').trim().slice(0, 220),
      fullText: chunk.text,
      score: finalScore
    };
  });

  blended.sort((a, b) => b.score - a.score);
  const filtered = blended.filter((r) => r.score > 0.05);
  const finalList = (filtered.length > 0 ? filtered : blended).slice(0, topK);

  return { results: finalList, usedEmbeddings };
}
